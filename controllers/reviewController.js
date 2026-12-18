const Review = require('../models/reviewModel');
const catchAsync = require('../util/CatchAsync.js');
const factory = require('./handlerFactory');
const AppError = require('../util/AppError');

exports.setTourUserIds = (req, res, next) => {
  if (!req.body.tour) req.body.tour = req.params.tourId;

  if (!req.body.user) req.body.user = req.user.id;

  next();
};
exports.getReview = factory.getOne(Review);

exports.getAllReviews = factory.getAll(Review);

exports.updateReview = catchAsync(async (req, res, next) => {
  const review = await Review.findById(req.params.id);
  if (!review) return next(new AppError('No review found with that ID.', 404));
  const ownerId = String(review.user._id || review.user);
  if (ownerId !== req.user.id && req.user.role !== 'admin') {
    return next(new AppError('You can only update your own reviews.', 403));
  }
  const updatedReview = await Review.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true
  });
  res.status(200).json({ status: 'success', data: { data: updatedReview } });
});

exports.createReview = factory.createOne(Review);

exports.getMyReviews = catchAsync(async (req, res) => {
  const reviews = await Review.find({ user: req.user.id }).populate('tour', 'name');
  res.status(200).json({
    status: 'success',
    results: reviews.length,
    data: { data: reviews }
  });
});

exports.deleteReview = catchAsync(async (req, res, next) => {
  const filter = { _id: req.params.id };
  if (req.user.role !== 'admin') filter.user = req.user.id;

  const deletedReview = await Review.findOneAndDelete(filter);
  if (!deletedReview) {
    const reviewExists = await Review.exists({ _id: req.params.id });
    if (!reviewExists) {
      return next(new AppError('No review found with that ID.', 404));
    }
    return next(new AppError('You can only delete your own reviews.', 403));
  }

  res.status(204).send();
});
