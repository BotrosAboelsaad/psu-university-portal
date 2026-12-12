const express = require("express");
const { validateRegistrationInput } = require("../middleware/validateInput");
const { register, login } = require("../controllers/authController");

const router = express.Router();
router.post("/register", validateRegistrationInput, register);
router.post("/login", login);

module.exports = router;