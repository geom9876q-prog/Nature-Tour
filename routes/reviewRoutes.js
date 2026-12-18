const express = require('express');

const reviewController = require('../controllers/reviewController.js');

const authController = require('../controllers/authController.js');
const router = express.Router({ mergeParams: true });

router.use(authController.protector);

router.get('/my-reviews', reviewController.getMyReviews);

router
  .route('/')
  .get(reviewController.getAllReviews)
  .post(
    authController.restrictTo('User'),
    reviewController.setTourUserIds,
    reviewController.createReview
  );

router
  .route('/:id')
  .patch(authController.restrictTo('User', 'admin'), reviewController.updateReview)
  .get(reviewController.getReview)
  .delete(authController.restrictTo('User', 'admin'), reviewController.deleteReview);

module.exports = router;
