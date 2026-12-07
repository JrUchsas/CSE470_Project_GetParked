const prisma = require('../prisma/client');

// @desc    Get all users
// @route   GET /api/users
// @access  Admin
const getAllUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        contact: true,
        role: true,
        createdAt: true,
      },
    });
    res.status(200).json(users);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get user by ID
// @route   GET /api/users/:id
// @access  Admin
const getUserById = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        name: true,
        email: true,
        contact: true,
        role: true,
        createdAt: true,
      },
    });

    if (user) {
      res.status(200).json(user);
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Update user
// @route   PUT /api/users/:id
// @access  Admin
const updateUser = async (req, res) => {
  const { name, email, contact, role } = req.body;
  const ALLOWED_ROLES = ['user', 'admin'];

  if (role !== undefined && !ALLOWED_ROLES.includes(role)) {
    return res.status(400).json({ message: 'Role must be user or admin' });
  }

  if (req.user?.id === req.params.id && role !== undefined && role !== 'admin') {
    return res.status(400).json({ message: 'Admins cannot revoke their own admin role' });
  }

  if (name !== undefined && !String(name).trim()) {
    return res.status(400).json({ message: 'Name cannot be empty' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const normalizedEmail = email !== undefined ? String(email).trim().toLowerCase() : user.email;
    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Email cannot be empty' });
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.params.id },
      data: {
        name: name !== undefined ? String(name).trim() : user.name,
        email: normalizedEmail,
        contact: contact !== undefined ? (contact ? String(contact).trim() : null) : user.contact,
        role: role || user.role,
      },
      select: {
        id: true,
        name: true,
        email: true,
        contact: true,
        role: true,
        createdAt: true,
      },
    });

    res.status(200).json(updatedUser);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ message: 'Email address is already in use' });
    }
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Delete user
// @route   DELETE /api/users/:id
// @access  Admin
const deleteUser = async (req, res) => {
  if (req.user?.id === req.params.id) {
    return res.status(400).json({ message: 'Cannot delete your own admin account' });
  }

  try {
    await prisma.user.delete({
      where: { id: req.params.id },
    });

    res.status(200).json({ message: 'User removed' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
};