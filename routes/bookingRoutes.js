const express = require('express');
const bookingController = require('../controllers/bookingController');
const authController = require('../controllers/authController');
const router = express.Router();

router.use(authController.protector);
router.post('/create-order/:tourId', bookingController.createOrder);
router.post('/verify-payment', bookingController.verifyPayment);
router.post('/payment-failed', bookingController.markPaymentFailed);
router.get('/my-bookings', bookingController.getMyBookings);
router.patch('/my-bookings/:id/cancel', bookingController.cancelMyBooking);
router.use(authController.restrictTo('admin', 'lead-guide'));
router.route('/').get(bookingController.getAllBookings).post(bookingController.createBooking);
router.route('/:id').get(bookingController.getBooking).patch(bookingController.updateBooking).delete(bookingController.deleteBooking);
module.exports = router;
