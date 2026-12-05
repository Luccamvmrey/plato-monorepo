-- CreateEnum
CREATE TYPE "OnboardingStatus" AS ENUM ('PENDING', 'COMPLETE', 'SKIPPED');

-- CreateEnum
CREATE TYPE "CoachAutonomy" AS ENUM ('ASK', 'ADJUST', 'FULL');

-- AlterTable
-- Rename e não drop: a duração já salva vira o máximo da faixa.
ALTER TABLE "AthleteProfile" RENAME COLUMN "sessionMinutes" TO "sessionMinutesMax";

-- AlterTable
ALTER TABLE "AthleteProfile" ADD COLUMN     "coachAutonomy" "CoachAutonomy" NOT NULL DEFAULT 'ASK',
ADD COLUMN     "onboarding" "OnboardingStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "sessionMinutesMin" INTEGER;

-- CreateTable
CREATE TABLE "CoachMessage" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "workoutId" INTEGER NOT NULL,
    "exerciseId" INTEGER,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "CoachMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CoachMessage_userId_workoutId_archivedAt_idx" ON "CoachMessage"("userId", "workoutId", "archivedAt");

-- AddForeignKey
ALTER TABLE "CoachMessage" ADD CONSTRAINT "CoachMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachMessage" ADD CONSTRAINT "CoachMessage_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "Workout"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachMessage" ADD CONSTRAINT "CoachMessage_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

