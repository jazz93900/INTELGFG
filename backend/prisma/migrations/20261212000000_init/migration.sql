-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "guestToken" TEXT,
    "isGuest" BOOLEAN NOT NULL DEFAULT true,
    "displayName" TEXT NOT NULL DEFAULT 'Arcane Apprentice',
    "avatarId" TEXT NOT NULL DEFAULT 'astral-mage',
    "totalScore" INTEGER NOT NULL DEFAULT 0,
    "sigilsCollected" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlayerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameProgress" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "highestUnlockedLevel" INTEGER NOT NULL DEFAULT 1,
    "sigilsUnlocked" JSONB NOT NULL DEFAULT '[]',
    "totalPlayTimeSec" INTEGER NOT NULL DEFAULT 0,
    "lastPlayedLevel" INTEGER NOT NULL DEFAULT 1,
    "lastPlayedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LevelCompletion" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "levelNumber" INTEGER NOT NULL,
    "levelName" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "stars" INTEGER NOT NULL DEFAULT 0,
    "bestScore" INTEGER NOT NULL DEFAULT 0,
    "bestTimeSec" INTEGER NOT NULL DEFAULT 0,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LevelCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerScore" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "levelNumber" INTEGER NOT NULL,
    "score" INTEGER NOT NULL,
    "accuracy" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "avgResponseMs" INTEGER NOT NULL DEFAULT 0,
    "spellsCast" INTEGER NOT NULL DEFAULT 0,
    "assistedCount" INTEGER NOT NULL DEFAULT 0,
    "durationSec" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GesturePreference" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "mappings" JSONB NOT NULL DEFAULT '{"open_palm":"shield","closed_fist":"attack","two_fingers":"special","circular_motion":"portal"}',
    "confidenceThreshold" DOUBLE PRECISION NOT NULL DEFAULT 0.68,
    "smoothingFrames" INTEGER NOT NULL DEFAULT 4,
    "sensitivity" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "calibrationDone" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GesturePreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccessibilitySetting" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "captionsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "visualSoundIndicators" BOOLEAN NOT NULL DEFAULT true,
    "directionalIndicators" BOOLEAN NOT NULL DEFAULT true,
    "highContrast" BOOLEAN NOT NULL DEFAULT false,
    "textScale" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "animationIntensity" TEXT NOT NULL DEFAULT 'full',
    "extendedTiming" BOOLEAN NOT NULL DEFAULT false,
    "simplifiedMode" BOOLEAN NOT NULL DEFAULT false,
    "adaptiveAssistanceEnabled" BOOLEAN NOT NULL DEFAULT true,
    "keyboardFallbackEnabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AccessibilitySetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameplayStatistic" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "totalSessions" INTEGER NOT NULL DEFAULT 0,
    "totalGesturesAttempted" INTEGER NOT NULL DEFAULT 0,
    "totalGesturesSucceeded" INTEGER NOT NULL DEFAULT 0,
    "totalFalseActivations" INTEGER NOT NULL DEFAULT 0,
    "avgInferenceLatencyMs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "avgResponseTimeMs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "adaptiveInterventionsCount" INTEGER NOT NULL DEFAULT 0,
    "recentHistory" JSONB NOT NULL DEFAULT '[]',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameplayStatistic_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerProfile_userId_key" ON "PlayerProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerProfile_guestToken_key" ON "PlayerProfile"("guestToken");

-- CreateIndex
CREATE UNIQUE INDEX "GameProgress_profileId_key" ON "GameProgress"("profileId");

-- CreateIndex
CREATE UNIQUE INDEX "LevelCompletion_profileId_levelNumber_key" ON "LevelCompletion"("profileId", "levelNumber");

-- CreateIndex
CREATE INDEX "PlayerScore_profileId_levelNumber_idx" ON "PlayerScore"("profileId", "levelNumber");

-- CreateIndex
CREATE UNIQUE INDEX "GesturePreference_profileId_key" ON "GesturePreference"("profileId");

-- CreateIndex
CREATE UNIQUE INDEX "AccessibilitySetting_profileId_key" ON "AccessibilitySetting"("profileId");

-- CreateIndex
CREATE UNIQUE INDEX "GameplayStatistic_profileId_key" ON "GameplayStatistic"("profileId");

-- AddForeignKey
ALTER TABLE "PlayerProfile" ADD CONSTRAINT "PlayerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameProgress" ADD CONSTRAINT "GameProgress_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LevelCompletion" ADD CONSTRAINT "LevelCompletion_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerScore" ADD CONSTRAINT "PlayerScore_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GesturePreference" ADD CONSTRAINT "GesturePreference_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccessibilitySetting" ADD CONSTRAINT "AccessibilitySetting_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameplayStatistic" ADD CONSTRAINT "GameplayStatistic_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
