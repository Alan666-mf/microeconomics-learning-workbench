import type { Request } from "express";

export interface AuthUser {
  id: string;
  username: string;
  role: "student" | "admin";
  status: "active" | "suspended" | "deleted";
}

export interface RequestWithUser extends Request {
  user?: AuthUser;
}

export interface SessionUser extends AuthUser {
  email: string | null;
  displayName: string;
  className: string;
  preferences: {
    showChartLabels: boolean;
    practiceFeedback: "instant" | "after-submit";
  };
}
