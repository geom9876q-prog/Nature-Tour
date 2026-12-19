const express = require("express");
const Tourcontroller = require("../controllers/tourroutes.js");
const authController = require("../controllers/authController.js");
const reviewController = require('../controllers/reviewController');
const reviewRouter = require('./reviewRoutes.js');
const cacheMiddleware = require("../util/cacheMiddleware");

const tourRouter = express.Router();
//const checkBody = Tourcontroller.checkBody;

//tourRouter.param("id", Tourcontroller.checkid);

tourRouter.get('/tours-within/:distance/center/:latlng/unit/:unit' , Tourcontroller.getToursWithin);

  tourRouter.get('/distances/:latlng/unit/:unit' , Tourcontroller.getDistances);
  


tourRouter.get("/top-5-cheap" , Tourcontroller.aliastour , Tourcontroller.getalltour);
tourRouter.get("/tour-stat",Tourcontroller.tourstat);
tourRouter.get("/getmonthdetails/:year", authController.protector, authController.restrictTo('admin', 'lead-guide', 'guide'),Tourcontroller.getmonth);


tourRouter.get( "/:id", cacheMiddleware(1800), Tourcontroller.gettour);
tourRouter.get( "/",cacheMiddleware(300),Tourcontroller.getalltour);
//tourRouter.post("/", checkBody , Tourcontroller.posttour);
tourRouter.post("/",authController.protector, authController.restrictTo('admin', 'lead-guide'), Tourcontroller.posttour);
tourRouter.patch("/:id", authController.protector, authController.restrictTo('admin', 'lead-guide'), Tourcontroller.authorizeTourImageUpload, Tourcontroller.uploadTourImages,
  Tourcontroller.resizeTourImages, Tourcontroller.patchtour);
tourRouter.delete("/:id",authController.protector ,authController.restrictTo("lead-guide" , "admin"), Tourcontroller.deletetour);

tourRouter.use('/:tourId/reviews', reviewRouter);

module.exports = tourRouter;

