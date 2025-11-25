const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const cors = require("cors");
const dotenv = require("dotenv");

const userRoutes = require("./routes/users");
const developerRoutes = require("./routes/developer");
const projectRoutes = require("./routes/project");
const unitRoutes = require("./routes/unit");
const zoneRoutes = require("./routes/zone");

dotenv.config();
const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/assets", express.static(path.join(__dirname, "assets")));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use("/api/users", userRoutes);
app.use("/api/developer", developerRoutes);
app.use("/api/project", projectRoutes);
app.use("/api/unit", unitRoutes);
app.use("/api/zone", zoneRoutes);

mongoose
  .connect(process.env.MONGO_URL)
  .then(() => {
    app.listen(process.env.PORT, () => {
      console.log(`Server running on port ${process.env.PORT}`);
    });
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
