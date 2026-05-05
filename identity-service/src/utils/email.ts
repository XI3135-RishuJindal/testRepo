import nodemailer from 'nodemailer';
import { config } from '../config';
import { logger } from './logger';

const transporter = nodemailer.createTransport({
  host: config.email.host,
  port: config.email.port,
  secure: config.email.secure,
  auth: config.email.user
    ? { user: config.email.user, pass: config.email.pass }
    : undefined,
});

export async function sendPasswordResetEmail(
  to: string,
  resetToken: string,
): Promise<void> {
  const resetUrl = `${config.oidc.baseUrl}/auth/reset-password?token=${resetToken}`;

  try {
    await transporter.sendMail({
      from: config.email.from,
      to,
      subject: 'Password Reset Request — Identity Service',
      text: `You requested a password reset. Use this link (valid for 1 hour):\n\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
      html: `
        <p>You requested a password reset for your Identity Service account.</p>
        <p><a href="${resetUrl}">Reset your password</a> (link valid for 1 hour)</p>
        <p>If you did not request this, please ignore this email.</p>
      `,
    });
    logger.info({ to }, 'Password reset email sent');
  } catch (err) {
    logger.error({ err, to }, 'Failed to send password reset email');
    throw err;
  }
}

export async function sendEmailVerification(
  to: string,
  verificationToken: string,
): Promise<void> {
  const verifyUrl = `${config.oidc.baseUrl}/auth/verify-email?token=${verificationToken}`;

  try {
    await transporter.sendMail({
      from: config.email.from,
      to,
      subject: 'Verify your email — Identity Service',
      text: `Please verify your email by visiting:\n\n${verifyUrl}`,
      html: `
        <p>Welcome to Identity Service! Please verify your email address.</p>
        <p><a href="${verifyUrl}">Verify email</a></p>
      `,
    });
    logger.info({ to }, 'Verification email sent');
  } catch (err) {
    logger.error({ err, to }, 'Failed to send verification email');
    throw err;
  }
}
