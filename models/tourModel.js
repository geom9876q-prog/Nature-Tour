const mongoose = require('mongoose');
const slugify = require("slugify");
const validator = require("validator");
const User = require("./UserModel.js");

const tourSchema = new mongoose.Schema({
  
  name: {
    type: String,
    required: [true, 'A tour must have a name'],
    unique: true,
    trim: true,
    maxlength : [40 , 'Name cannot exceed 40 characters']
  },
  duration: {
    type: Number,
    required: [true, 'A tour must have a duration']
  },
  maxGroupSize: {
    type: Number,
    required: [true, 'A tour must have a group size']
  },
  difficulty: {
    type: String,
    required: [true, 'A tour must have a difficulty'],
    enum: {
            values: ['easy', 'medium', 'difficult'],
            message: 'Difficulty must be easy, medium or difficult'
        }
  },
  ratingsAverage: {
    type: Number,
    default: 4.5,
     min: [1, 'Rating must be at least 1'],
    max: [5, 'Rating cannot exceed 5'],
     set: val => Math.round(val * 10) / 10
  },
  ratingsQuantity: {
    type: Number,
    default: 0
  },
  price: {
    type: Number,
    required: [true, 'A tour must have a price']
  },
  priceDiscount: {
    type: Number
  },
  summary: {
    type: String,
    trim: true
  },
  description: {
    type: String,
    trim: true 
  },
  imageCover: {
    type: String
  },
  images: [String],
  createdAt: {
    type: Date,
    default: Date.now
  },
  startDates: [Date],

  slug : String ,

  secretTour : {
     type : Boolean ,
     default : false
  },

  PriceDiscount :
  {
    type : Number,
    validate : {
      validator : function(val) {
        return val < this.price
      },
      message : 'Discount price must be below regular price'
    }
  },

  startLocation : {
     type : {
        type : String,
        default : "Point",
        enum : ["Point"]
     },
     coordinates: [Number],
     address: String,
     description: String
  },

  locations: [
  {
    type: {
      type: String,
      default: 'Point',
      enum: ['Point']
    },
    coordinates: [Number],
    address: String,
    description: String,
    day: Number
  }
],
 guides: [
  {
    type: mongoose.Schema.ObjectId,
    ref: 'User'
  }
]

},
  {

  toJSON : { virtuals : true },
  toObject : { virtuals : true }

  }

  );

tourSchema.virtual("durationweek").get(function() {
       return this.duration/7;
});

tourSchema.pre('save' , function(){ // works for create and save 

    this.slug = slugify(this.name , {
      lower : true
    });

});

tourSchema.index({ slug: 1 });
tourSchema.index({ startLocation: '2dsphere' });

// Compound index
tourSchema.index({
  price: 1,
  ratingsAverage: -1
});

tourSchema.index({ price: 1 });

/* tourSchema.pre('save' ,  async function() {

  const guidesPromises = this.guides.map(async id =>
    await User.findById(id)
  );

  this.guides = await Promise.all(guidesPromises);

  });*/

/*tourSchema.post('save' , function(doc , next){
    console.log(doc);
    next();
});
*/

tourSchema.pre(/^find/, function() {
  this.populate({
    path: 'guides',
    select: '-__v -passwordChangedAt -password'
  });
});

/*tourSchema.pre(/^find/ , function() {
   this.find({ secretTour : { $ne : false}});
});*/

tourSchema.pre(/^find/ , function() {
   this.start = Date.now();
});

tourSchema.post(/^find/ , function(doc) { // new version moongoose dont need next();
   console.log(`Query tool ${ Date.now() - this.start}milliseconds`);

});

/*tourSchema.pre("aggregate" , function(){
  this.pipeline().unshift(
    {
      $match : {
          secretTour: true
      }
    }
  );
});
*/

tourSchema.virtual('reviews' , {
  ref : "Review",
  foreignField : "tour",
  localField : "_id"
})

const Tour = mongoose.model('Tour', tourSchema);

module.exports = Tour;