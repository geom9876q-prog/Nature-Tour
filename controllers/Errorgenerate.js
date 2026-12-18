const AppError = require('../util/AppError.js');

const sendErrorDev = (err, res) => {
    res.status(err.statusCode).json({
        status: err.status,
        message: err.message,
        error: err,
        stack: err.stack
    });
};

const handleCastErrorDB = err => {
    const message = `Invalid ${err.path}: ${err.value}`;
    return new AppError(message, 400);
};

const handleDuplicateFieldsDB = err => {
    const value = err.errmsg.match(/(["'])(\\?.)*?\1/)[0];

    const message = `Duplicate field value: ${value}. Please use another value!`;

    return new AppError(message, 400);
};

const handleValidationError = (err) => {
    const error = Object.values(err.errors).map(el => el.message);

    const message = `invalid input data ${error.join('.')}`;

    return new AppError(message , 400);
}

const handleJWTError = (err) =>{
    return new AppError('Invalid token. Please log in again.', 401);
};

const handleJWTExpiredError = (err) => {
    return new AppError('Your token has expired! Please log in again.', 401);
};

const sendErrorProd = (err, res) => {

    let error = err;

    if(error.name === "CastError")
    {
        error = handleCastErrorDB(error);
    }

     if (error.code === 11000) {
        error = handleDuplicateFieldsDB(error);
    }

    if(error.name === "ValidationError")
    {
        error = handleValidationError(error);
    }

    if(error.name === "JsonWebTokenError")
    {
        error = handleJWTError(error);
    }

    if(error.name === "TokenExpiredError")
    {
        error = handleJWTExpiredError(error);
    }

    if (error.isOperational) {
        res.status(error.statusCode).json({
            status: error.status,
            message: error.message
        });
    } else {
        console.log(error.isOpertional);

        res.status(500).json({
            status: 'error',
            message: 'Something went very wrong!'
        });
    }
};

const handle = (err, req, res, next) => {
    err.statusCode = err.statusCode || 500;
    err.status = err.status || 'error';

     if (process.env.NODE_ENV === 'development') {
        sendErrorDev(err, res);
    } else if (process.env.NODE_ENV === 'production') {
        sendErrorProd(err, res);
    }
};

module.exports = handle;