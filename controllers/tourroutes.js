const fs = require("fs");
const Tour = require('../models/tourModel');
const APIFeatures = require('../util/APIFeatures.js');
const CatchAsync = require("./../util/CatchAsync.js");
const AppError = require('../util/AppError.js');
const factory = require('./handlerFactory');
const multer = require('multer');
const sharp = require('sharp');
const { uploadToCloudinary } = require('../util/cloudinary');
//const filepath = "./4-natours/starter/dev-data/data/tours-simple.json";

//const tours = JSON.parse(fs.readFileSync("./4-natours/starter/dev-data/data/tours-simple.json", "utf-8"));

/*const checkid = (req,res,next , val) =>{

    const id = Number(val);

    const tour = tours.find((element) =>{
        return element.id === id;
    });

      if (!tour) {
        return res.status(404).json({
            message: "The particular tour was not found"
        });
    }
    req.tour = tour;
    next();
} */

/*const checkBody =(req,res,next) =>{
    if(!req.body.name || !req.body.price)
    {
        return res.status(404).json({
            status : "no name , price is found"
        });
    }
    next();
}*/
const multerStorage = multer.memoryStorage();

const multerFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image')) {
    cb(null, true);
  } else {
    cb(
      new AppError('Not an image! Please upload only images.', 400),
      false
    );
  }
};

const upload = multer({
  storage: multerStorage,
  fileFilter: multerFilter
});

const authorizeTourImageUpload = (req, res, next) => {
  if (req.is('multipart/form-data') && req.user.role !== 'admin') {
    return next(new AppError('Only admins can upload tour images.', 403));
  }
  next();
};

const uploadTourImages = upload.fields([
  {
    name: 'imageCover',
    maxCount: 1
  },
  {
    name: 'images',
    maxCount: 3
  }
]);
const resizeTourImages = CatchAsync(async (req, res, next) => {
  const imageCover = req.files?.imageCover?.[0];
  const images = req.files?.images || [];

  if (!imageCover && images.length === 0) return next();

  if (imageCover) {
    const buffer = await sharp(imageCover.buffer)
      .resize(2000, 1333)
      .jpeg({ quality: 90 })
      .toBuffer();

    const result = await uploadToCloudinary(buffer, {
      folder: 'natours/tours'
    });

    req.body.imageCover = result.secure_url;
  }

  if (images.length > 0) {
    req.body.images = await Promise.all(
      images.map(async (file) => {
        const buffer = await sharp(file.buffer)
          .resize(2000, 1333)
          .jpeg({ quality: 90 })
          .toBuffer();

        const result = await uploadToCloudinary(buffer, {
          folder: 'natours/tours'
        });

        return result.secure_url;
      })
    );
  }

  return next();
});

function aliastour(req, res, next) {

    console.log('MIDDLEWARE EXECUTED');

    req.url = '/?sort=-price&limit=5&fields=name,price,duration';

    console.log('Updated query:', req.query);

    next();

}

const gettour = factory.getOne(Tour, {
  path: 'reviews'
});

const getalltour = factory.getAll(Tour);

const posttour = factory.createOne(Tour);

const patchtour = factory.updateOne(Tour);

const deletetour =factory.deleteOne(Tour);

const tourstat = CatchAsync(async (req,res)=>{

    const stat = await Tour.aggregate([

        {
         $match : {
            ratingsAverage : { $gte : 4.5}
         }
     },

     {
        $group : {
            _id : "$difficulty",

            averageRating : {
                $avg : '$ratingsAverage'
            },
            
             averagePrice: {
                        $avg: '$price'
             },

                    minPrice: {
                        $min: '$price'
             },

                    maxPrice: {
                        $max: '$price'
              },

                    numRatings: {
                        $sum: '$ratingsQuantity'
               },

                    numTours: {
                        $sum: 1
              }

        }
     },

     {
        $sort : {
             averagePrice: 1
        }
     }

    ]);

    res.status(200).json({
            status: 'success',
            data: {
                stat
            }
        });
  

});

const getmonth = CatchAsync(async (req,res) =>
{
   

        const years = req.params.year * 1 ;

        const tour = await Tour.aggregate([
            {
                $unwind : '$startDates'
            },

            {
                $match : {
                    startDates : {
                        $gte : new Date(`${years}-01-01`),
                        $lte : new Date(`${years + 1}-01-01`)
                    }
                }
            },

            {
                $group : {
                    _id : {
                        $month : '$startDates'
                    },

                     numTourStarts: {
                        $sum: 1
                    },
                    tours: {
                        $push: '$name'
                    }
                }
            },

             {
                $addFields: {
                    month: '$_id'
                }
            },
            {
                $project: {
                    _id: 0
                }
            },
            {
                $sort: {
                    numTourStarts: -1
                }
            },
            {
                $limit: 12
            }


        ]);
        
        res.status(200).json({
            message : "sucessfully retrived",
            data :{
                tour
            }
        })
    
});

const getToursWithin = CatchAsync(async (req, res, next) => {
  const { distance, latlng, unit } = req.params;

  const [lat, lng] = latlng.split(',');

  if (!lat || !lng) {
    return next(
      new AppError(
        'Please provide latitude and longitude in the format lat,lng.',
        400
      )
    );
  }

  const radius =
    unit === 'mi' ? distance / 3963.2 : distance / 6378.1;

  const tours = await Tour.find({
    startLocation: {
      $geoWithin: {
        $centerSphere: [[lng, lat], radius]
      }
    }
  });

  res.status(200).json({
    status: 'success',
    results: tours.length,
    data: {
      data: tours
    }
  });
});

const getDistances = CatchAsync(async (req, res, next) => {
  const { latlng, unit } = req.params;

  const [lat, lng] = latlng.split(',');

  if (!lat || !lng) {
    return next(
      new AppError(
        'Please provide latitude and longitude in the format lat,lng.',
        400
      )
    );
  }

  const multiplier =
    unit === 'mi' ? 0.000621371 : 0.001;

  const distances = await Tour.aggregate([
    {
      $geoNear: {
        near: {
          type: 'Point',
          coordinates: [lng * 1, lat * 1]
        },
        distanceField: 'distance',
        distanceMultiplier: multiplier
      }
    },
    {
      $project: {
        distance: 1,
        name: 1
      }
    }
  ]);

  res.status(200).json({
    status: 'success',
    data: {
      data: distances
    }
  });
});

//module.exports ={ gettour , posttour , patchtour , deletetour , checkid , checkBody};

module.exports ={ gettour , posttour , patchtour , deletetour , getalltour, aliastour , tourstat , getmonth ,getToursWithin , 
  getDistances, uploadTourImages, resizeTourImages, authorizeTourImageUpload
};
