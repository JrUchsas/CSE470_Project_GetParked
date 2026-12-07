const prisma = require('../prisma/client');

// @desc    Create new feedback
// @route   POST /api/feedback
// @access  Private
const createFeedback = async (req, res) => {
  const { rating, comment, reservationHistoryId } = req.body;
  const userId = req.user.id; // from protect middleware

  if (rating === undefined || rating === null || !reservationHistoryId) {
    return res.status(400).json({ message: 'Rating and reservation ID are required.' });
  }

  const parsedRating = Number(rating);
  if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
    return res.status(400).json({ message: 'Rating must be an integer between 1 and 5.' });
  }

  try {
    const reservation = await prisma.reservationHistory.findUnique({
      where: { id: reservationHistoryId },
    });
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation record not found.' });
    }
    if (req.user.role !== 'admin' && reservation.userId !== userId) {
      return res.status(403).json({ message: 'Not authorized to leave feedback for this reservation.' });
    }

    // Check if feedback for this reservation already exists
    const existingFeedback = await prisma.feedback.findUnique({
      where: { reservationHistoryId },
    });

    if (existingFeedback) {
      return res.status(400).json({ message: 'Feedback has already been submitted for this reservation.' });
    }

    const sanitizedComment =
      typeof comment === 'string' && comment.trim() ? comment.trim().slice(0, 1000) : null;

    const feedback = await prisma.feedback.create({
      data: {
        rating: parsedRating,
        comment: sanitizedComment,
        userId: reservation.userId,
        reservationHistoryId,
      },
    });

    res.status(201).json(feedback);
  } catch (error) {
    res.status(500).json({ message: 'Server error while creating feedback.' });
  }
};

// @desc    Get all feedback
// @route   GET /api/feedback
// @access  Private/Admin
const getAllFeedback = async (req, res) => {
  try {
    const feedback = await prisma.feedback.findMany({
      include: {
        user: { select: { name: true, email: true } },
        reservationHistory: { select: { slotLocation: true } },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
    res.json(feedback);
  } catch (error) {
    res.status(500).json({ message: 'Server error while fetching feedback.' });
  }
};

module.exports = { createFeedback, getAllFeedback };
