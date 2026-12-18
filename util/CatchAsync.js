const CatchAsync = (fn) =>{
    return (req,res,next) =>{
        fn(req,res,next).catch(err => next(err)); // or use .catch(next) automatically takes to global 
                                                 // middleware 
    }
};

module.exports = CatchAsync;