const express = require("express");
const authController = require("../controllers/authController.js");
const multer = require('multer');

const upload = multer({
  dest: 'public/image/users'
});


const UserRouter = express.Router();
const Usercontroller = require("../controllers/userroutes.js");

UserRouter.post("/signup" , authController.signup);
UserRouter.post("/login" , authController.login);
UserRouter.post('/forgotPassword', authController.forgotPassword);
UserRouter.get('/resetPassword/:token', (req, res) => {
  res.redirect(302, `/reset-password.html#${encodeURIComponent(req.params.token)}`);
});
UserRouter.patch('/resetPassword/:token', authController.resetPassword);

UserRouter.use(authController.protector);
UserRouter.patch( '/updateMyPassword',authController.protector,authController.updateMyPassword);
UserRouter.patch( '/updateMe',authController.protector, Usercontroller.uploadUserPhoto, Usercontroller.resizeUserPhoto, Usercontroller.updateMe);
UserRouter.delete('/deleteMe',authController.protector ,Usercontroller.deleteMe);

UserRouter.get('/me',authController.protector,Usercontroller.getMe,Usercontroller.getuser);

UserRouter.use(authController.restrictTo('admin'));

UserRouter.get("/" ,Usercontroller.getAllUser );
UserRouter.post("/" ,Usercontroller.postuser );
UserRouter.get("/:id", Usercontroller.getuser);
UserRouter.patch("/:id" ,Usercontroller.patchuser );
UserRouter.delete("/:id" ,Usercontroller.deleteuser );

module.exports = UserRouter;
