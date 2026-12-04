
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const rateLimit = require("express-rate-limit");

const app = express();

const PORT = process.env.PORT || 10000;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH;
const SESSION_SECRET = process.env.SESSION_SECRET;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN;

// Ensure all required environment variables are configured.
if (
  !ADMIN_USERNAME ||
  !ADMIN_PASSWORD_HASH ||
  !SESSION_SECRET ||
  !FRONTEND_ORIGIN
) {
  throw new Error("Missing required environment variables.");
}

app.set("trust proxy", 1);

app.use(helmet());

app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true
  })
);

app.use(express.json({ limit: "10kb" }));

app.use(
  session({
    name: "blits_admin_session",
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 8 * 60 * 60 * 1000
    }
  })
);

// Limit repeated login attempts.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many login attempts. Try again later."
  }
});

// Protect administrator-only routes.
function requireAdmin(req, res, next) {
  if (req.session?.admin !== true) {
    return res.status(401).json({
      authenticated: false,
      error: "Administrator authentication required."
    });
  }

  next();
}

// Health check.
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Administrator login.
app.post("/api/admin/login", loginLimiter, async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      username.length > 100 ||
      password.length > 200
    ) {
      return res.status(400).json({
        error: "Invalid username or password."
      });
    }

    const usernameMatches = username === ADMIN_USERNAME;

    const passwordMatches = await bcrypt.compare(
      password,
      ADMIN_PASSWORD_HASH
    );

    // TEMPORARY DIAGNOSTICS: never logs credentials or secrets.
    console.log("Admin login diagnostic:", {
      usernameMatches,
      passwordMatches
    });

    if (!usernameMatches || !passwordMatches) {
      return res.status(401).json({
        error: "Incorrect username or password."
      });
    }

    // Create a fresh session after successful authentication.
    req.session.regenerate((error) => {
      if (error) {
        console.error("Session regeneration failed:", error);

        return res.status(500).json({
          error: "Could not create administrator session."
        });
      }

      req.session.admin = true;

      req.session.save((saveError) => {
        if (saveError) {
          console.error("Session save failed:", saveError);

          return res.status(500).json({
            error: "Could not save administrator session."
          });
        }

        return res.json({
          authenticated: true
        });
      });
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      error: "Login failed."
    });
  }
});

// Check current administrator session.
app.get("/api/admin/session", (req, res) => {
  res.json({
    authenticated: req.session?.admin === true
  });
});

// Example protected endpoint.
app.get("/api/admin/protected", requireAdmin, (req, res) => {
  res.json({
    authorized: true
  });
});

// Administrator logout.
app.post("/api/admin/logout", (req, res) => {
  if (!req.session) {
    return res.json({
      authenticated: false
    });
  }

  req.session.destroy((error) => {
    if (error) {
      console.error("Logout error:", error);

      return res.status(500).json({
        error: "Logout failed."
      });
    }

    res.clearCookie("blits_admin_session", {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/"
    });

    res.json({
      authenticated: false
    });
  });
});

// Start authentication server.
app.listen(PORT, () => {
  console.log(
    `Blits-cs authentication server listening on ${PORT}`
  );
});
