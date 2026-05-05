import nodemailer from "nodemailer";
import { config } from "../config";
import { logger } from "./logger";

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.email.host,
      port: config.email.port,
      secure: config.email.secure,
      auth:
        config.email.user && config.email.pass
          ? { user: config.email.user, pass: config.email.pass }
          : undefined,
    });
  }
  return transporter;
}

export async function sendPasswordResetEmail(
  to: string,
  resetToken: string
): Promise<void> {
  const resetUrl = `${config.server.baseUrl}/auth/password-reset/confirm?token=${resetToken}`;

  await getTransporter().sendMail({
    from: config.email.from,
    to,
    subject: "Reset your password",
    text: `You requested a password reset. Click the link below within 1 hour:\n\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
    html: `
      <p>You requested a password reset. Click the link below within 1 hour:</p>
      <p><a href="${resetUrl}">${resetUrl}</a></p>
      <p>If you did not request this, ignore this email.</p>
    `,
  });

  logger.info("Password reset email sent", { to });
}

export async function sendEmailVerification(
  to: string,
  verificationToken: string
): Promise<void> {
  const verifyUrl = `${config.server.baseUrl}/auth/email/verify?token=${verificationToken}`;

  await getTransporter().sendMail({
    from: config.email.from,
    to,
    subject: "Verify your email address",
    text: `Please verify your email by clicking the link below:\n\n${verifyUrl}`,
    html: `
      <p>Please verify your email address by clicking the link below:</p>
      <p><a href="${verifyUrl}">${verifyUrl}</a></p>
    `,
  });

  logger.info("Email verification sent", { to });
}

export async function sendWelcomeEmail(to: string, firstName: string): Promise<void> {
  await getTransporter().sendMail({
    from: config.email.from,
    to,
    subject: `Welcome to ${config.service.name}`,
    text: `Hi ${firstName},\n\nWelcome to ${config.service.name}! Your account has been created.`,
    html: `<p>Hi ${firstName},</p><p>Welcome to <strong>${config.service.name}</strong>! Your account has been created.</p>`,
  });

  logger.info("Welcome email sent", { to });
}
