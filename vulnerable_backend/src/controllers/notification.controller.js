const Notification = require("../models/Notification");

async function clearNotifications(req, res) {
  await Notification.deleteMany({ user: req.user._id });
  return res.json({ message: "Notifications cleared." });
}

module.exports = { clearNotifications };
