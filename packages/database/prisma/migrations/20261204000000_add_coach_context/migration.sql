-- CreateEnum
CREATE TYPE "TrainingGoal" AS ENUM ('HYPERTROPHY', 'STRENGTH', 'RECOMPOSITION', 'GENERAL_FITNESS');

-- CreateEnum
CREATE TYPE "ExperienceLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "CoachNoteCategory" AS ENUM ('INJURY', 'PREFERENCE', 'GOAL', 'CONTEXT', 'OTHER');

-- CreateTable
CREATE TABLE "AthleteProfile" (
    "userId" INTEGER NOT NULL,
    "goal" "TrainingGoal",
    "experience" "ExperienceLevel",
    "daysPerWeek" INTEGER,
    "sessionMinutes" INTEGER,
    "equipment" "Equipment"[],
    "limitations" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AthleteProfile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "CoachNote" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "category" "CoachNoteCategory" NOT NULL,
    "content" TEXT NOT NULL,
    "exerciseId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "CoachNote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CoachNote_userId_archivedAt_idx" ON "CoachNote"("userId", "archivedAt");

-- CreateIndex
CREATE INDEX "CoachNote_exerciseId_idx" ON "CoachNote"("exerciseId");

-- AddForeignKey
ALTER TABLE "AthleteProfile" ADD CONSTRAINT "AthleteProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachNote" ADD CONSTRAINT "CoachNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachNote" ADD CONSTRAINT "CoachNote_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE SET NULL ON UPDATE CASCADE;

