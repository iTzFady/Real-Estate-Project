const User = require("../models/User");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res
        .status(400)
        .json({ error: "Email already in use", code: "EMAIL_ALREADY_USED" });
    }
    const hashed = await bcrypt.hash(password, 10);
    const user = new User({
      name,
      email,
      password: hashed,
    });
    await user.save();
    res
      .status(201)
      .json({ message: "User Registered", code: "USER_REGISTERED" });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({
        error: "Wrong email or password",
        code: "INVALID_CREDENTIALS",
      });
    }
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );
    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        role: user.role,
      },
      code: "LOGIN_SUCCESSFUL",
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
exports.getProfile = (req, res) => {
  res.json({
    id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    role: req.user.role,
  });
};
exports.verifyToken = (req, res) => {
  res.status(200).json({ valid: true });
};
