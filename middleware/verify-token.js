// import { createRemoteJWKSet, jwtVerify } from "jose";

// const clientUrl =
//   process.env.CLIENT_URL ||
//   process.env.BETTER_AUTH_URL ||
//   (process.env.NODE_ENV === "production"
//     ? "https://book-nook-client-alpha.vercel.app"
//     : "http://localhost:3000");
// let jwks;

// function getJwks() {
//   if (!jwks) {
//     jwks = createRemoteJWKSet(new URL("/api/auth/jwks", clientUrl));
//   }

//   return jwks;
// }

// export async function verifyToken(req, res, next) {
//   const authorization = req.get("authorization");
//   const match = authorization?.match(/^Bearer\s+(\S+)$/i);

//   if (!match) {
//     return res.status(401).json({ msg: "Unauthorized!" });
//   }

//   try {
//     const { payload } = await jwtVerify(match[1], getJwks(), {
//       audience: "booknook-api",
//     });

//     if (typeof payload.sub !== "string" || typeof payload.email !== "string") {
//       return res.status(401).json({ msg: "Unauthorized!" });
//     }

//     req.auth = {
//       userId: payload.sub,
//       userEmail: payload.email,
//       userName:
//         typeof payload.name === "string" ? payload.name : payload.email,
//     };

//     return next();
//   } catch (error) {
//     const errorCode =
//       error && typeof error === "object" && "code" in error
//         ? error.code
//         : undefined;

//     if (
//       error instanceof TypeError ||
//       (typeof errorCode === "string" &&
//         errorCode.startsWith("ERR_JWKS_") &&
//         errorCode !== "ERR_JWKS_NO_MATCHING_KEY")
//     ) {
//       console.error("Unable to verify tokens because the JWKS endpoint failed.");
//       return res
//         .status(503)
//         .json({ msg: "Authentication service unavailable." });
//     }

//     return res.status(401).json({ msg: "Unauthorized!" });
//   }
// }
