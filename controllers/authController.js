
const User = require("../models/UserModel.js");
const CatchAsync = require("./../util/CatchAsync.js");
const JWT = require("jsonwebtoken");
const AppError = require('../util/AppError.js');
const { promisify } = require('util');
const Email = require('../util/email.js');
const crypto = require('crypto');

const signToken = id => {
  return JWT.sign(
    { id },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE }
  );
};

const createSendToken = (user, statusCode, res) => {
  const token = signToken(user._id);

  const cookieoption = {
    expires: new Date(
      Date.now() +
      process.env.JWT_COOKIES_EXPIRES_IN * 24 * 60 * 60 * 1000
    ),
    httpOnly: true
  };

  if (process.env.NODE_ENV === 'production') {
    cookieoption.secure = true;
  }

  res.cookie('jwt', token, cookieoption);

  user.password = undefined;

  res.status(statusCode).json({
    status: 'success',
    token,
    user
  });
};

const signup = CatchAsync(async (req, res, next) => {
  const newuser = await User.create({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
    passwordConfirm: req.body.passwordConfirm
  });

  return createSendToken(newuser, 201, res);
});

const login = CatchAsync(async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return next(new AppError("Both email and password is needed!", 400));
  }

  const user = await User.findOne({ email }).select("+password");

  if (!user) {
    return next(new AppError("invalid email or password", 401));
  }

  const checkpass = await user.correctPassword(password, user.password);

  if (!checkpass) {
    return next(new AppError("invalid email or password", 401));
  }

  const token = signToken(user._id);

  res.status(200).json({
    message: "login sucess",
    token
  });
});

const protector = CatchAsync(async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (!token) {
    return next(new AppError("you are not logged in", 401));
  }

  const decoded = await promisify(JWT.verify)(
    token,
    process.env.JWT_SECRET
  );

  const currentUser = await User.findById(decoded.id);

  if (!currentUser) {
    return next(new AppError(
      'The user belonging to this token no longer exists.',
      401
    ));
  }

  if (currentUser.changedPasswordAfter(decoded.iat)) {
    return next(new AppError(
      'User recently changed password! Please log in again.',
      401
    ));
  }

  req.user = currentUser;
  next();
});

const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError(
        "you dont have permission to acess this",
        403
      ));
    }

    next();
  };
};

const forgotPassword = CatchAsync(async (req, res, next) => {
  const user = await User.findOne({
    email: req.body.email
  });

  if (!user) {
    return next(
      new AppError('There is no user with that email address.', 404)
    );
  }

  const resetToken = user.createPasswordResetToken();

  await user.save({ validateBeforeSave: false });

  // Send the reset link to the frontend, not the backend.
  const frontendURL = (
    process.env.FRONTEND_URL ||
    `${req.protocol}://${req.get('host')}`
  ).replace(/\/$/, '');

  const resetURL =
    `${frontendURL}/reset-password.html#${encodeURIComponent(resetToken)}`;

  try {
    await new Email(user, resetURL).sendPasswordReset();

    res.status(200).json({
      status: 'success',
      message: 'Token sent to email!'
    });

  } catch (err) {
    console.error('Password reset email failed:', err);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;

    await user.save({ validateBeforeSave: false });

    return next(new AppError(
      'There was an error sending the email. Try again later!',
      500
    ));
  }
});

const resetPassword = CatchAsync(async (req, res, next) => {
  const hashtoken = crypto
    .createHash('sha256')
    .update(req.params.token)
    .digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashtoken,
    passwordResetExpires: { $gt: Date.now() }
  });

  if (!user) {
    return next(new AppError('Token is invalid or has expired', 400));
  }

  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;

  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;

  await user.save();

  const token = signToken(user._id);

  res.status(200).json({
    status: 'success',
    token
  });
});

const updateMyPassword = CatchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id).select('+password');

  if (!(await user.correctPassword(
    req.body.passwordCurrent,
    user.password
  ))) {
    return next(new AppError('Your current password is wrong.', 401));
  }

  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;

  await user.save();

  createSendToken(user, 200, res);
});

module.exports = {
  signup,
  login,
  protector,
  restrictTo,
  forgotPassword,
  resetPassword,
  updateMyPassword
};
