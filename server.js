process.on('uncaughtException', err => {
    console.log('UNCAUGHT EXCEPTION!');
    console.log(err.name, err.message);

    process.exit(1);
});

const mongoose = require("mongoose");
const dotenv = require('dotenv');

const result = dotenv.config({
    path: `${__dirname}/config.env`
});


const app = require("./index.js");

const port = process.env.PORT || 5000;

const requiredEnvironmentVariables = [
    'DATABASE',
    'DATABASE_PASSWORD',
    'JWT_SECRET',
    'JWT_EXPIRE',
    'JWT_COOKIES_EXPIRES_IN'
];

const missingEnvironmentVariables = requiredEnvironmentVariables.filter(
    variableName => !process.env[variableName]
);

if (missingEnvironmentVariables.length > 0) {
    throw new Error(
        `Missing required environment variables: ${missingEnvironmentVariables.join(', ')}`
    );
}

const DB = process.env.DATABASE.replace('<db_password>', process.env.DATABASE_PASSWORD);

console.log(process.env.NODE_ENV);

mongoose.connect(DB).then(() => {
     console.log("DB ATLAS connection sucessful");
});


const server = app.listen(port , ()=>{
    console.log(`the server is running in port ${port}`);

});

process.on("unhandledRejection" , err =>{
     console.log(err.name, err.message);

    console.log('UNHANDLED REJECTION! Shutting down...');

    server.close(() =>{
        process.exit(1);
    });

});
