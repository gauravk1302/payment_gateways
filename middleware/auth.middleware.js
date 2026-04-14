import { ApiError, catchAsync } from "./error.middleware";
import jwt, { decode } from "jsonwebtoken";

export const isAuthenticated = catchAsync(async(req,res,next) => {
    const token = req.cookies.token;

    if(!token){
        throw new ApiError("You are not logged in" , 401)
    }

    try {
        const decoded = jwt.verify(token,process.env.SECRET_KEY);
        //In the generateToken we there just encoded the toekn and all the other things so here we can decode 
        req.id = decoded.userId;
        next();
    } catch (error) {
        throw new ApiError("JWT Token error",401)
    }
})