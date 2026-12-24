import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

interface LogAuditInput {
  actorId?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Prisma.InputJsonValue;
}

interface NotifyUserInput {
  userId: string;
  title: string;
  message: string;
  type: string;
}

export async function logAudit({
  actorId = null,
  action,
  targetType,
  targetId,
  metadata,
}: LogAuditInput) {
  return prisma.auditLog.create({
    data: {
      actorId,
      action,
      targetType,
      targetId,
      metadata: metadata ?? Prisma.JsonNull,
    },
  });
}

export async function notifyUser({
  userId,
  title,
  message,
  type,
}: NotifyUserInput) {
  return prisma.notification.create({
    data: {
      userId,
      title,
      message,
      type,
    },
  });
}
