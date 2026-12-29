const express = require("express");
const router = express.Router();

const authController = require("../controllers/authController");
const rateLimit = require("express-rate-limit");
const qrAuthController = require("../controllers/qrAuthController");

const qrInitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many QR codes generated. Please try again in a few minutes." },
});
const qrPollLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many QR status checks. Please refresh the login page." },
});
const qrApproveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many QR approval attempts. Please wait a bit." },
});
const { requireAuth } = require("../middleware/auth");
const { loginLimiter, otpLimiter, passwordResetLimiter } = require("../middleware/rateLimiters");
const {
  validateLogin,
  validateForgotPassword,
  validateResetPassword,
  validateOtpLoginRequest,
  validateOtpLoginVerify,
  validateChangePassword,
  validateRecoverUsername,
} = require("../middleware/validators");

// Public — password login
router.post("/login", loginLimiter, validateLogin, authController.login);

// Public — passwordless OTP login (email or mobile)
router.post("/otp-login/request", otpLimiter, validateOtpLoginRequest, authController.requestOtpLogin);
router.post("/otp-login/verify", otpLimiter, validateOtpLoginVerify, authController.verifyOtpLogin);
router.post("/otp-login/select-account", otpLimiter, authController.selectAccountLogin);

router.post("/recover-username", otpLimiter, validateRecoverUsername, authController.recoverUsername);

router.post("/refresh", authController.refresh);
router.post("/forgot-password", passwordResetLimiter, validateForgotPassword, authController.requestPasswordReset);
router.post("/reset-password", passwordResetLimiter, validateResetPassword, authController.resetPassword);

// Authenticated
router.post("/logout", authController.logout);
router.post("/logout-all", requireAuth, authController.logoutAll);
router.get("/sessions", requireAuth, authController.listSessions);
router.delete("/sessions/:sessionId", requireAuth, authController.revokeSession);
router.post("/change-password", requireAuth, passwordResetLimiter, validateChangePassword, authController.changePassword);
router.patch("/me/credentials", requireAuth, passwordResetLimiter, authController.updateMyCredentials);


// QR Login (WhatsApp-Web style: public init/claim/cancel, auth+CSRF lookup/approve/reject)
router.post("/qr/init", qrInitLimiter, qrAuthController.initQrLogin);
router.post("/qr/claim", qrPollLimiter, qrAuthController.claimQrLogin);
router.post("/qr/cancel", qrPollLimiter, qrAuthController.cancelQrLogin);
router.get("/qr/lookup", requireAuth, qrAuthController.lookupQrLogin);
router.post("/qr/approve", requireAuth, qrApproveLimiter, qrAuthController.approveQrLogin);
router.post("/qr/reject", requireAuth, qrApproveLimiter, qrAuthController.rejectQrLogin);

module.exports = router;
