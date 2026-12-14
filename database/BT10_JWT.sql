IF DB_ID(N'BT10_JWT') IS NULL
BEGIN
    CREATE DATABASE [BT10_JWT];
END
GO

USE [BT10_JWT];
GO

IF OBJECT_ID(N'dbo.users', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[users]
    (
        [id] BIGINT IDENTITY(1,1) NOT NULL,
        [full_name] NVARCHAR(100) NOT NULL,
        [email] NVARCHAR(150) NOT NULL,
        [images] NVARCHAR(MAX) NULL,
        [password] NVARCHAR(255) NOT NULL,
        [created_at] DATETIME2 NULL,
        [updated_at] DATETIME2 NULL,
        CONSTRAINT [PK_users] PRIMARY KEY ([id]),
        CONSTRAINT [UQ_users_email] UNIQUE ([email])
    );
END
GO

IF OBJECT_ID(N'dbo.tokens', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[tokens]
    (
        [id] BIGINT IDENTITY(1,1) NOT NULL,
        [token] NVARCHAR(1000) NOT NULL,
        [token_type] NVARCHAR(20) NOT NULL,
        [revoked] BIT NOT NULL CONSTRAINT [DF_tokens_revoked] DEFAULT (0),
        [expired] BIT NOT NULL CONSTRAINT [DF_tokens_expired] DEFAULT (0),
        [created_at] DATETIME2 NULL,
        [expires_at] DATETIME2 NOT NULL,
        [user_id] BIGINT NOT NULL,
        CONSTRAINT [PK_tokens] PRIMARY KEY ([id]),
        CONSTRAINT [UQ_tokens_token] UNIQUE ([token]),
        CONSTRAINT [FK_tokens_users] FOREIGN KEY ([user_id]) REFERENCES [dbo].[users] ([id])
    );
END
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE [name] = N'IX_tokens_user_id'
      AND [object_id] = OBJECT_ID(N'dbo.tokens')
)
BEGIN
    CREATE INDEX [IX_tokens_user_id] ON [dbo].[tokens] ([user_id], [id] DESC);
END
GO
