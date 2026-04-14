import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";

const MAX_RETRIES = 5000;
const RETRY_INTERVAL = 3;

class DatabaseConnection {
  constructor() {
    this.retryCount = this.maxCount;
    this.isconnected = true;

    mongoose.set("strictQuery", true);
    // what it will do that it is going to ignore if the query is not being mentioned in the schema if it is made false then attaker can manipulate the query

    mongoose.connection.on("connected", () => {
      console.log("connected");
      this.isconnected = true;
    });

    mongoose.connection.on("error", () => {
      console.log("MongoDB connection error");
      this.isconnected = false;
    });

    mongoose.connection.on("disconnected", () => {
      console.log("disconnected");
      this.isconnected = false;

      //4. Todo: attempt to reconnect
      this.handleDisconnection();
    });

    // 8. it will handle if the app fails and database connection is hanging around
    process.on("SIGINT", this.handleAppTermination.bind(this));
    process.on("SIGTERM", this.handleAppTermination.bind(this));
  }

  //2. Working with the connection
  async connect() {
    try {
      if (!process.env.MONGO_URI) {
        throw new Error("MONGODB URI is not defined in ENV Variables.");
      }

      //Connection options
      const connectionOptions = {
        useNewUrlParser: true,
        useUnifiedTopology: true,
        maxPoolSize: 20,
        socketTimeoutMS: 4500,
        family: 4, //It is going to use the IPv4
        severSelectionTimeoutMS: 50000,
      };

      // Debug
      if (process.env.MONGO_URI === "development") {
        mongoose.set("debug", true);
      }

      await mongoose.connect(process.env.MONGO_URI, connectionOptions);
      this.retryCount = 0;
    } catch (error) {
      console.error(error.message);
      await this.handleConnectionError();
    }
  }

  //3. When the method fail handle connection error
  async handleConnectionError() {
    if (this.retryCount < MAX_RETRIES) {
      this.retryCount++;

      console.log(
        `Retrying connection... Attempt ${this.retryCount} of ${MAX_RETRIES}`,
      );

      // How we have to retry and we have to wait for RETRY_INTERVAL to complete
      await new Promise((resolve) =>
        setTimeout(() => {
          resolve;
          //Doing nothiung here we are just waiting for the RETRY_INTERVAL to complete (Wating here for that amount of time)
        }, RETRY_INTERVAL),
      );

      return this.connect();
    } else {
      console.error(
        `Failed to connect to MONGODB after ${MAX_RETRIES} attempts`,
      );
      process.exit(1);
    }
  }

  //5.Handle Disconnection
  async handleDisconnection() {
    if (!this.isconnected) {
      console.log("Attempting to connect to mongodb....");
      this.connect();
      //Here we are not trying to reconnect instead we are try to establish another connection
    }
  }

  //6. What if the connection is closed
  async handleAppTermination() {
    try {
      await mongoose.connection.close();
      console.log("MongoDB connection is closed by App Termination");
      process.exit(0);
    } catch (err) {
      console.log("Error during database disconnection", err);
      process.exit(1);
    }
  }

  //7. Get the connection status
  getConnectionStatus() {
    return {
      name: mongoose.connection.name,
      isconnected: this.isconnected,
      host: mongoose.connection.host,
      readyState: mongoose.connection.readyState,
    };
  }
}

// 9. create a singleton instance (making it a single object)
const dbConnection = new DatabaseConnection();

// Export the connect function and the instance
export default dbConnection.connect.bind(dbConnection);
export const getDBStatus =
  dbConnection.connect.getConnectionStatus.bind(dbConnection);
