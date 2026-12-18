class APIFeatures
{
    constructor(query , querystring)
    {
        this.query = query;
        this.querystring = querystring;
    }

     filter()
     {
         const query = {...this.querystring}; // saving the query using dot ...if not then original is updated
    
         const excludedFields = ['page', 'sort', 'limit', 'fields'];
    
         excludedFields.forEach(el => {
             delete query[el];
         });
    
    
         let querystring = JSON.stringify(query);
    
         console.log('Before conversion:', querystring);
    
         querystring = querystring.replace(/\b(gte|lte|gt|lt)\b/g, match =>`$${match}`);
    
         this.query = this.query.find(JSON.parse(querystring));

          return this;  // this return the object 
    
      }

      sort()
      {
            if(this.querystring.sort) // sorting query 
            {
                let sortquery = this.querystring.sort.split(',').join(' ');
                this.query = this.query.sort(sortquery); 
            }
            else
            {
                this.query = this.query.sort('-createdAt');
            }

            return this;
      }

      limitfield()
      {
         // FIELD LIMITING
        if (this.querystring.fields) {
                const fields = this.querystring.fields.split(',').join(' ');
                this.query = this.query.select(fields);
        } else {
            this.query = this.query.select('-__v');
        }

        return this;
      }

      pagination()
      {
            const page = this.querystring.page * 1 || 1;
            const limit = this.querystring.limit * 1 || 100;
            const skip = (page - 1) * limit;

            this.query = this.query.skip(skip).limit(limit);

         return this;
      }

}


module.exports = APIFeatures;
