import Razorpay from "razorpay";
import { Course } from "../models/course.model.js";
import { CoursePurchase } from "../models/coursePurchase.model.js";
import crypto from "crypto";

//razorpay instance
var razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

razorpay.orders.all().then(console.log).catch(console.error);

//creating an order
export const createRazorpayOrder = async (req, res) => {
  try {
    const userId = req.id;
    const { courseId } = req.body;
    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ message: "Course not found" });

    //new course purchase
    const newPurchase = new CoursePurchase({
      course: courseId,
      user: userId,
      amount: course.price,
      status: "pending",
    });

    //razorpay options it will provide all the data
    const options = {
      amount: course.price * 100, //amount in paise
      currency: "INR",
      receipt: `course_${courseId}`,
      notes: {
        //These are basically your own key value pairs.
        courseId: courseId,
        userId: userId,
      },
    };

    const order = await razorpay.orders.create(options);

    //you should definitely match the amount as well that whatever the amount is being deducted and whatever the price of the course here.Just go ahead and match it because things can go sometimes a little bit wrong here.
    newPurchase.paymentId = order.id;
    await newPurchase.save();

    res.status(200).json({
      success: true,
      order,
      course: {
        name: course.title,
        description: course.descrption,
      },
    });
  } catch (error) {
    console.log("Failed to create order", error);
    res.status(500).json({
      message: "Failed to create Razorpay order",
      error: error.message,
    });
  }
};

//This is a mandatory step that allows you to confirm the authenticity of the details returned to the checkout for successful payments.Now somebody might intercept the request and send you the fake data.So in that case Razorpay allows you to have a signature based verification so that you can check whether it was a properly returned order from Razorpay or not.
export const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body;
    //verify them
    const body = razorpay_order_id + "|" + razorpay_payment_id;

    // calculate the hash this Mac underscore Sha.You need to actually calculate that in your own language.
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest("hex");
    // match the signature
    const isAuthentic = expectedSignature === razorpay_signature;

    if (!isAuthentic) {
      return res.status(400).json({ message: "Payment verification failed" });
    }

    // Update purchase record
    const purchase = await CoursePurchase.findOne({
      paymentId: razorpay_order_id,
    });
    if (!purchase) {
      return res.status(404).json({ message: "Purchase record not found" });
    }

    purchase.status = "completed";
    await purchase.save();

    res.status(200).json({
      success: true,
      message: "Payment verified successfully",
      courseId: purchase.course,
    });
  } catch (error) {
    console.error("Error verifying payment:", error);
    res
      .status(500)
      .json({ message: "Error verifying payment", error: error.message });
  }
};
