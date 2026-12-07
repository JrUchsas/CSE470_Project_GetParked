const prisma = require('../prisma/client');

// @desc    Create a new share request
// @route   POST /api/share/request
// @access  Private
const createShareRequest = async (req, res) => {
  const { slotId, originalUserId, requestedStartTime, requestedEndTime, initialMessage } = req.body;
  const requesterId = req.user.id; // User sending the request

  try {
    // Basic validation
    if (!slotId || !originalUserId || !requestedStartTime || !requestedEndTime) {
      return res.status(400).json({ message: 'Missing required fields for share request.' });
    }

    const start = new Date(requestedStartTime);
    const end = new Date(requestedEndTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
      return res.status(400).json({ message: 'Requested end time must be after start time.' });
    }

    // Ensure the slot exists, is currently Reserved, and is reserved by the original user
    const slot = await prisma.slot.findUnique({
      where: { id: slotId },
      include: { user: { select: { id: true, name: true } } },
    });

    if (!slot || slot.status !== 'Reserved' || slot.reservedBy !== originalUserId) {
      return res.status(404).json({ message: 'Slot is not currently reserved by the specified user.' });
    }

    // Ensure requester is not the original user
    if (requesterId === originalUserId) {
      return res.status(400).json({ message: 'Cannot send a share request to yourself.' });
    }

    // Ensure requester owns a vehicle compatible with this slot type
    const requesterVehicles = await prisma.vehicle.findMany({
      where: { ownerId: requesterId },
    });
    const hasMatchingVehicle = requesterVehicles.some(
      (v) => !slot.type || (v.type && v.type.toLowerCase() === slot.type.toLowerCase())
    );
    if (!hasMatchingVehicle) {
      return res.status(400).json({ message: 'You need a registered vehicle matching this bay type to request sharing.' });
    }

    // Check for overlapping pending requests for the same slot and requester
    const existingRequest = await prisma.shareRequest.findFirst({
      where: {
        slotId,
        requesterId,
        status: 'PENDING',
        OR: [
          { requestedStartTime: { lte: new Date(requestedEndTime) }, requestedEndTime: { gte: new Date(requestedStartTime) } },
        ],
      },
    });

    if (existingRequest) {
      return res.status(400).json({ message: 'You already have a pending share request for this bay and time.' });
    }

    const shareRequest = await prisma.shareRequest.create({
      data: {
        slotId,
        originalUserId,
        requesterId,
        requestedStartTime: new Date(requestedStartTime),
        requestedEndTime: new Date(requestedEndTime),
        initialMessage,
        status: 'PENDING',
      },
      include: {
        slot: { select: { location: true, type: true } },
        originalUser: { select: { name: true, email: true } },
        requester: { select: { name: true, email: true } },
      },
    });

    res.status(201).json({ message: 'Share request sent successfully.', shareRequest });
  } catch (error) {
    res.status(500).json({ message: 'Server error while creating share request.' });
  }
};

// @desc    Get share requests for the authenticated user (both sent and received)
// @route   GET /api/share/requests
// @access  Private
const getShareRequestsForUser = async (req, res) => {
  const userId = req.user.id;

  try {
    const requests = await prisma.shareRequest.findMany({
      where: {
        OR: [
          { originalUserId: userId }, // Requests sent to this user
          { requesterId: userId },    // Requests sent by this user
        ],
      },
      include: {
        slot: { select: { location: true, type: true } },
        originalUser: { select: { name: true, email: true } },
        requester: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(requests);
  } catch (error) {
    res.status(500).json({ message: 'Server error while fetching share requests.' });
  }
};

// Shared helper to accept a share request and update the slot reservation
const acceptAndTransferSlot = async (id, userId) => {
  const shareRequest = await prisma.shareRequest.findUnique({
    where: { id },
    include: { slot: true },
  });

  if (!shareRequest) {
    return { status: 404, error: 'Share request not found.' };
  }

  if (shareRequest.originalUserId !== userId) {
    return { status: 403, error: 'Not authorized to accept this request.' };
  }

  if (shareRequest.status !== 'PENDING') {
    return { status: 400, error: 'Request is not pending.' };
  }

  if (!shareRequest.slot || shareRequest.slot.status !== 'Reserved' || shareRequest.slot.reservedBy !== userId) {
    return {
      status: 409,
      error: 'This reservation is no longer active or has already been transferred.',
    };
  }

  // Find a matching vehicle owned by the requester for this slot type (case-insensitive)
  const requesterVehicles = await prisma.vehicle.findMany({
    where: { ownerId: shareRequest.requesterId },
  });
  const matchingVehicle = requesterVehicles.find(
    (v) =>
      !shareRequest.slot?.type ||
      (v.type && v.type.toLowerCase() === shareRequest.slot.type.toLowerCase())
  );

  if (!matchingVehicle) {
    return {
      status: 400,
      error: 'Requester no longer has a matching vehicle registered for this bay.',
    };
  }

  const atomicTransfer = await prisma.slot.updateMany({
    where: {
      id: shareRequest.slotId,
      status: 'Reserved',
      reservedBy: userId,
    },
    data: {
      status: 'Reserved',
      reservedBy: shareRequest.requesterId,
      vehicleId: matchingVehicle.id,
      bookingStart: shareRequest.requestedStartTime,
      bookingEnd: shareRequest.requestedEndTime,
    },
  });

  if (atomicTransfer.count === 0) {
    return {
      status: 409,
      error: 'This reservation is no longer active or has already been transferred.',
    };
  }

  const updatedSlot = await prisma.slot.findUnique({
    where: { id: shareRequest.slotId },
    include: { user: { select: { id: true, name: true } }, vehicle: true },
  });

  // Sync Booking records: close previous active booking and create one for the new driver
  await prisma.booking.updateMany({
    where: {
      slotId: shareRequest.slotId,
      status: 'ACTIVE',
    },
    data: { status: 'CANCELLED' },
  });

  await prisma.booking.create({
    data: {
      slotId: shareRequest.slotId,
      userId: shareRequest.requesterId,
      vehicleId: matchingVehicle.id,
      bookingStart: shareRequest.requestedStartTime,
      bookingEnd: shareRequest.requestedEndTime,
      status: 'ACTIVE',
    },
  });

  const updatedRequest = await prisma.shareRequest.update({
    where: { id },
    data: { status: 'ACCEPTED' },
  });

  // Close any competing pending share requests for this bay and previous owner
  await prisma.shareRequest.updateMany({
    where: {
      slotId: shareRequest.slotId,
      originalUserId: userId,
      status: 'PENDING',
      id: { not: id },
    },
    data: {
      status: 'REJECTED',
      rejectionMessage: 'Bay was assigned to another share request.',
    },
  });

  return { status: 200, updatedRequest, updatedSlot };
};

// @desc    Accept a share request
// @route   PUT /api/share/requests/:id/accept
// @access  Private (Original User Only)
const acceptShareRequest = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  try {
    const result = await acceptAndTransferSlot(id, userId);
    if (result.error) {
      return res.status(result.status).json({ message: result.error });
    }
    res.json({
      message: 'Share request accepted. Bay assigned to the requester.',
      updatedRequest: result.updatedRequest,
      updatedSlot: result.updatedSlot,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error while accepting share request.' });
  }
};

// @desc    Reject a share request
// @route   PUT /api/share/requests/:id/reject
// @access  Private (Original User Only)
const rejectShareRequest = async (req, res) => {
  const { id } = req.params;
  const { message } = req.body; // Get message from body
  const userId = req.user.id; // User rejecting the request

  try {
    const shareRequest = await prisma.shareRequest.findUnique({
      where: { id },
    });

    if (!shareRequest) {
      return res.status(404).json({ message: 'Share request not found.' });
    }

    if (shareRequest.originalUserId !== userId) {
      return res.status(403).json({ message: 'Not authorized to reject this request.' });
    }

    if (shareRequest.status !== 'PENDING') {
      // If already rejected, allow updating the message, but not changing status again
      if (shareRequest.status === 'REJECTED') {
        const updatedRequest = await prisma.shareRequest.update({
          where: { id },
          data: { rejectionMessage: message || null }, // Update message, allow null
        });
        return res.json({ message: 'Rejection message updated.', updatedRequest });
      }
      return res.status(400).json({ message: 'Request is not pending.' });
    }

    const updatedRequest = await prisma.shareRequest.update({
      where: { id },
      data: {
        status: 'REJECTED',
        rejectionMessage: message || null, // Set message when rejecting
      },
    });

    res.json({ message: 'Share request rejected.', updatedRequest });
  } catch (error) {
    res.status(500).json({ message: 'Server error while rejecting share request.' });
  }
};

// @desc    Send a rejection message for a share request
// @route   POST /api/share/requests/:id/reject-message
// @access  Private (Original User Only)
const sendShareRejectionMessage = async (req, res) => {
  const { id } = req.params;
  let { message } = req.body;
  const userId = req.user.id; // User sending the rejection message

  // Ensure message is a string, even if empty or null from frontend
  if (message === undefined || message === null) {
    message = '';
  }

  try {
    const shareRequest = await prisma.shareRequest.findUnique({
      where: { id },
    });

    if (!shareRequest) {
      return res.status(404).json({ message: 'Share request not found.' });
    }

    // Ensure the user sending the message is the original user of the slot
    if (shareRequest.originalUserId !== userId) {
      return res.status(403).json({ message: 'Not authorized to send rejection message for this request.' });
    }

    // Update the share request with the rejection message
    const updatedRequest = await prisma.shareRequest.update({
      where: { id },
      data: { rejectionMessage: message },
    });

    res.json({ message: 'Rejection message sent successfully.', updatedRequest });
  } catch (error) {
    res.status(500).json({ message: 'Server error while sending rejection message.' });
  }
};

// @desc    Get relevant pending share request for a specific slot and the authenticated user
// @route   GET /api/share/requests/relevant/:slotId
// @access  Private
const getRelevantPendingShareRequest = async (req, res) => {
  const { slotId } = req.params;
  const currentUserId = req.user.id; // User making the request

  

  try {
    const shareRequest = await prisma.shareRequest.findFirst({
      where: {
        slotId: slotId,
        status: 'PENDING',
        OR: [
          { originalUserId: currentUserId }, // Current user is the owner of the slot
          { requesterId: currentUserId },    // Current user is the one who sent the request
        ],
      },
      include: {
        slot: { select: { location: true, type: true } },
        originalUser: { select: { name: true, email: true } },
        requester: { select: { name: true, email: true } },
      },
    });

    res.json(shareRequest || null);
  } catch (error) {
    res.status(500).json({ message: 'Server error while fetching relevant pending share request.' });
  }
};

// @desc    Accept a share request and cancel the original user's overlapping reservation
// @route   PUT /api/share/requests/:id/accept-and-cancel
// @access  Private (Original User Only)
const acceptShareRequestAndCancelMyReservation = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  try {
    const result = await acceptAndTransferSlot(id, userId);
    if (result.error) {
      return res.status(result.status).json({ message: result.error });
    }
    res.json({
      message: 'Share request accepted and previous reservation removed.',
      updatedRequest: result.updatedRequest,
      updatedSlot: result.updatedSlot,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error while accepting share request and cancelling reservation.' });
  }
};

// @desc    Accept a share request and edit the original user's overlapping reservation
// @route   PUT /api/share/requests/:id/accept-and-edit
// @access  Private (Original User Only)
const acceptShareRequestAndEditMyReservation = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  try {
    const result = await acceptAndTransferSlot(id, userId);
    if (result.error) {
      return res.status(result.status).json({ message: result.error });
    }
    res.json({
      message: 'Share request accepted and reservation updated.',
      updatedRequest: result.updatedRequest,
      updatedSlot: result.updatedSlot,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error while accepting share request and editing reservation.' });
  }
};

// @desc    Send a message within a share request chat
// @route   POST /api/share/requests/:id/message
// @access  Private (Participants Only)
const sendShareMessage = async (req, res) => {
  const { id } = req.params; // shareRequestId
  const { content } = req.body;
  const senderId = req.user.id;

  if (!content || !content.trim()) {
    return res.status(400).json({ message: 'Message content is required.' });
  }

  try {
    const shareRequest = await prisma.shareRequest.findUnique({
      where: { id },
    });

    if (!shareRequest) {
      return res.status(404).json({ message: 'Share request not found.' });
    }

    // Ensure sender is a participant in the share request
    if (shareRequest.originalUserId !== senderId && shareRequest.requesterId !== senderId) {
      return res.status(403).json({ message: 'Not authorized to send messages to this request.' });
    }

    const shareMessage = await prisma.shareMessage.create({
      data: {
        shareRequestId: id,
        senderId,
        content: content.trim(),
      },
      include: { sender: { select: { name: true } } },
    });

    res.status(201).json({ message: 'Message sent.', shareMessage });
  } catch (error) {
    res.status(500).json({ message: 'Server error while sending message.' });
  }
};

// @desc    Get messages for a specific share request chat
// @route   GET /api/share/requests/:id/messages
// @access  Private (Participants Only)
const getShareMessages = async (req, res) => {
  const { id } = req.params; // shareRequestId
  const userId = req.user.id;

  try {
    const shareRequest = await prisma.shareRequest.findUnique({
      where: { id },
    });

    if (!shareRequest) {
      return res.status(404).json({ message: 'Share request not found.' });
    }

    // Ensure user is a participant in the share request
    if (shareRequest.originalUserId !== userId && shareRequest.requesterId !== userId) {
      return res.status(403).json({ message: 'Not authorized to view messages for this request.' });
    }

    const messages = await prisma.shareMessage.findMany({
      where: { shareRequestId: id },
      include: { sender: { select: { name: true } } },
      orderBy: { createdAt: 'asc' },
    });

    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: 'Server error while fetching messages.' });
  }
};

module.exports = {
  createShareRequest,
  getShareRequestsForUser,
  acceptShareRequest,
  rejectShareRequest,
  sendShareRejectionMessage,
  acceptShareRequestAndCancelMyReservation,
  acceptShareRequestAndEditMyReservation,
  getRelevantPendingShareRequest,
  sendShareMessage,
  getShareMessages,
};
