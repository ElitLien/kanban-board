declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        email: string;

        sessionId: string;
      };

      validatedQuery?: unknown;

      validatedParams?: unknown;
    }
  }
}

export {};
