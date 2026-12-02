import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../db.js';
import { authenticateToken, generateToken, hashPassword, comparePassword } from '../middleware/auth.js';
import { validate } from '../middleware/validation.js';
import { loginSchema, registerSchema } from '../middleware/validation.js';

const authRouter = Router();

/**
 * GET /personas — Public. Return all users (without passwordHash) for demo persona switching.
 */
authRouter.get('/personas', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        fullName: true,
        email: true,
        phoneNumber: true,
        role: true,
        department: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    res.json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /login — Public. Validate with loginSchema. Authenticate with email + password.
 */
authRouter.post('/login', validate(loginSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    // If user has a password hash, verify it
    if (user.passwordHash) {
      const isValid = await comparePassword(password, user.passwordHash);
      if (!isValid) {
        return res.status(401).json({ success: false, error: 'Invalid credentials' });
      }
    } else if (password) {
      // User has no password set but one was provided — reject
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const token = generateToken({ id: user.id, email: user.email, role: user.role, fullName: user.fullName });

    const { passwordHash, ...userWithoutPassword } = user;
    res.json({ success: true, data: { user: userWithoutPassword, token } });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /register — Public. Create a new user account.
 */
authRouter.post('/register', validate(registerSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { fullName, email, password, role, department, phoneNumber } = req.body;

    // Check if email already exists
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ success: false, error: 'Email already registered' });
    }

    const hashedPassword = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash: hashedPassword,
        role: role || 'STUDENT',
        department: department || null,
        phoneNumber: phoneNumber || null,
      },
    });

    const token = generateToken({ id: user.id, email: user.email, role: user.role, fullName: user.fullName });

    const { passwordHash, ...userWithoutPassword } = user;
    res.status(201).json({ success: true, data: { user: userWithoutPassword, token } });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /me — Protected. Return current authenticated user.
 */
authRouter.get('/me', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phoneNumber: true,
        role: true,
        department: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /demo-login — Public. Accept email only for demo persona switching (no password required).
 * Preserves backward compatibility with the demo UI.
 */
authRouter.post('/demo-login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, error: 'Email is required' });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ success: false, error: 'User not found' });
    }

    const token = generateToken({ id: user.id, email: user.email, role: user.role, fullName: user.fullName });

    const { passwordHash, ...userWithoutPassword } = user;
    res.json({ success: true, data: { user: userWithoutPassword, token } });
  } catch (error) {
    next(error);
  }
});

export { authRouter };
