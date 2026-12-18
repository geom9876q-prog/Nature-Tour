const mongoose = require('mongoose');
const validator = require('validator');
const bcrypt = require('bcryptjs');
const crypto = require("crypto");

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Please tell us your name!']
    },

    email: {
        type: String,
        required: [true, 'Please provide your email'],
        unique: true,
        lowercase: true,
        validate: [validator.isEmail, 'Please provide a valid email']
    },

    role :{
        type : String,
        enum :['User' , 'guide' , 'lead-guide' , 'admin'],
        default : 'User'
    },

    photo: {
        type: String,
        default: 'default.jpg'
        },

    password: {
        type: String,
        required: [true, 'Please provide a password'],
        minlength: 8,
        select : false
    },

    passwordConfirm: {
        type: String,
        required: [true, 'Please confirm your password'],
        validate : {
            validator : function(el) {
                return el === this.password;
            },
            message : "passwords are not same"
        }
    },
    passwordChangedAt: Date,
    passwordResetToken: String,
    passwordResetExpires: Date,
    active: {
    type: Boolean,
    default: true,
    select: false
  }
});

userSchema.pre(/^find/, function() {
  this.find({ active: { $ne: false } });
});

userSchema.pre("save" , async function(){

    if(!this.isModified('password'))
    {
        return 
    }

    this.password = await bcrypt.hash(this.password , 12);

    this.passwordConfirm = undefined;
});

userSchema.pre("save" , function() {

    if(!this.isModified('password') || this.isNew)
    {
        return ; //next is not requires as mongodb automatically transfer control
    }

     this.passwordChangedAt = Date.now() - 1000;
     

});

userSchema.methods.correctPassword = async function(candidatepass , userpass){
    return await bcrypt.compare(candidatepass , userpass);
};

userSchema.methods.changedPasswordAfter = function(JWTTimestamp)
{
    if (this.passwordChangedAt) {
        const changedTimestamp = parseInt(
            this.passwordChangedAt.getTime() / 1000,
            10
        );

        return JWTTimestamp < changedTimestamp;
    }

    return false;
};

userSchema.methods.createPasswordResetToken = function() {

    const resettoken = crypto.randomBytes(32).toString("hex");

    this.passwordResetToken = crypto.createHash('sha256').update(resettoken)
    .digest('hex');

    this.passwordResetExpires = Date.now() + 10 * 60 * 1000;

  // 4. Return original token
    return resettoken;
};


const User = mongoose.model('User', userSchema);



module.exports = User;
