const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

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

    if (new Date(requestedStartTime) >= new Date(requestedEndTime)) {
      return res.status(400).json({ message: 'Requested end time must be after start time.' });
    }

    // Ensure the slot exists and is reserved by the original user
    const slot = await prisma.slot.findUnique({
      where: { id: slotId },
      include: { user: true },
    });

    if (!slot || slot.reservedBy !== originalUserId) {
      return res.status(404).json({ message: 'Slot not found or not reserved by the specified user.' });
    }

    // Ensure requester is not the original user
    if (requesterId === originalUserId) {
      return res.status(400).json({ message: 'Cannot send a share request to yourself.' });
    }

    // Check for overlapping existing requests for the same slot and requester
    const existingRequest = await prisma.shareRequest.findFirst({
      where: {
        slotId,
        requesterId,
        status: { in: ['PENDING', 'ACCEPTED'] },
        OR: [
          { requestedStartTime: { lte: new Date(requestedEndTime) }, requestedEndTime: { gte: new Date(requestedStartTime) } },
        ],
      },
    });

    if (existingRequest) {
      return res.status(400).json({ message: 'An active share request for this slot and time already exists.' });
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

  // Find a matching vehicle owned by the requester for this slot type
  const matchingVehicle = await prisma.vehicle.findFirst({
    where: {
      ownerId: shareRequest.requesterId,
      ...(shareRequest.slot?.type ? { type: shareRequest.slot.type } : {}),
    },
  });

  await prisma.slot.update({
    where: { id: shareRequest.slotId },
    data: {
      status: 'Reserved',
      reservedBy: shareRequest.requesterId,
      vehicleId: matchingVehicle ? matchingVehicle.id : null,
      bookingStart: shareRequest.requestedStartTime,
      bookingEnd: shareRequest.requestedEndTime,
    },
  });

  const updatedRequest = await prisma.shareRequest.update({
    where: { id },
    data: { status: 'ACCEPTED' },
  });

  return { status: 200, updatedRequest };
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
    res.json({ message: 'Share request accepted.', updatedRequest: result.updatedRequest });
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

    if (!shareRequest) {
      return res.status(404).json({ message: 'No relevant pending share request found.' });
    }

    res.json(shareRequest);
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
    res.json({ message: 'Share request accepted and reservation cancelled.', updatedRequest: result.updatedRequest });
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
    res.json({ message: 'Share request accepted and reservation updated.', updatedRequest: result.updatedRequest });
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
