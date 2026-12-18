const User = require("../models/UserModel.js");
const CatchAsync = require("./../util/CatchAsync.js");
const factory = require('./handlerFactory');
const multer = require('multer');
const AppError = require('../util/AppError.js');
const sharp = require('sharp');
const { uploadToCloudinary } = require('../util/cloudinary');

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


const uploadUserPhoto = upload.single('photo');


const resizeUserPhoto = CatchAsync(async (req, res, next) => {
  if (!req.file) return next();

  const buffer = await sharp(req.file.buffer)
    .resize(500, 500)
    .jpeg({ quality: 90 })
    .toBuffer();

  const result = await uploadToCloudinary(buffer, {
    folder: 'natours/users'
  });

  req.file.filename = result.secure_url;

  return next();
});


const filterobj =(obj , ...allowedfiled) =>{
    newobj = {};

    Object.keys(obj).forEach(el =>{
        if(allowedfiled.includes(el))
        {
            newobj[el] = obj[el];
        }
    });

    return newobj;
}

const updateMe = CatchAsync(async(req , res, next) => {

    console.log(req.file);
    console.log(req.body);

    if(req.body.password || req.body.passwordConfirm)
    {
        return next(new AppError('This route is not for password updates. Please use /updateMyPassword.',
        400));
    }

    const filterobject = filterobj(req.body, 'name' , 'email'); //all all other fields to include here 
     
    if (req.file) filterobject.photo = req.file.filename;

    const updateduser = await User.findByIdAndUpdate(req.user.id ,filterobject ,{ new : true ,runValidators : true});

    res.status(200).json({
    status: 'success',
    data: {
      user: updateduser
    }
  });

});

  const deleteMe = CatchAsync(async (req, res, next) => {
         await User.findByIdAndUpdate(req.user.id, { active: false });
        res.status(204).send();
});

const getMe = (req, res, next) => {
  req.params.id = req.user.id;
  next();
};

const getuser = factory.getOne(User);

const getAllUser = factory.getAll(User);

const postuser =(req,res) =>{

        res.status(200).json({
            message : " subcessfull"
        });   

};

const patchuser =factory.updateOne(User);

const deleteuser = factory.deleteOne(User);

module.exports ={ getuser , postuser , patchuser , deleteuser , updateMe ,deleteMe ,  getAllUser 
  , getMe, uploadUserPhoto , resizeUserPhoto };
