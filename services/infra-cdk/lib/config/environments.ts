/**
 * Supports dev, val, qa, prod, and review environments
 */

import { Duration } from 'aws-cdk-lib'
import { RetentionDays } from 'aws-cdk-lib/aws-logs'

export type Environment = 'dev' | 'val' | 'prod' | 'qa' | 'review'

export interface DatabaseConfig {
    minCapacity: number
    maxCapacity: number
    backupRetentionDays: number
    passwordRotationDays: number
    deletionProtection: boolean
    enableDataApi: boolean
}

export interface LambdaConfig {
    memorySize: number
    timeout: Duration
    architecture: 'x86_64' | 'arm64'
}

export interface MonitoringConfig {
    logRetentionDays: RetentionDays
}

export interface DeploymentFeatures {
    enablePostgresVm: boolean
}

export interface EnvironmentConfig {
    account: string
    region: string
    environment: Environment
    database: DatabaseConfig
    lambda: LambdaConfig
    monitoring: MonitoringConfig
    features: DeploymentFeatures
}

// Base configuration for composition
const BASE_CONFIG = {
    region: 'us-east-1',
    database: {
        minCapacity: 1,
        maxCapacity: 16,
        passwordRotationDays: 30,
        enableDataApi: true,
    },
    lambda: {
        timeout: Duration.seconds(29),
        architecture: 'x86_64' as const,
    },
} as const

// Stage-specific overrides only
const STAGE_OVERRIDES = {
    dev: {
        database: { backupRetentionDays: 1, deletionProtection: false },
        lambda: { memorySize: 1024 },
        monitoring: {
            logRetentionDays: RetentionDays.ONE_WEEK,
        },
        features: {
            enablePostgresVm: true,
        },
    },
    val: {
        database: { backupRetentionDays: 7, deletionProtection: true },
        lambda: { memorySize: 1024 },
        monitoring: {
            logRetentionDays: RetentionDays.ONE_MONTH,
        },
        features: {
            enablePostgresVm: true,
        },
    },
    prod: {
        database: {
            backupRetentionDays: 30,
            deletionProtection: true,
            enableDataApi: false,
        },
        lambda: { memorySize: 2048 },
        monitoring: {
            logRetentionDays: RetentionDays.THREE_MONTHS,
        },
        features: {
            enablePostgresVm: true,
        },
    },
    // qa intentionally mirrors val's profile exactly - qa and val are meant to never diverge
    qa: {
        database: { backupRetentionDays: 7, deletionProtection: true },
        lambda: { memorySize: 1024 },
        monitoring: {
            logRetentionDays: RetentionDays.ONE_MONTH,
        },
        features: {
            enablePostgresVm: true,
        },
    },
    review: {
        database: { backupRetentionDays: 1, deletionProtection: false },
        lambda: { memorySize: 512 },
        monitoring: {
            logRetentionDays: RetentionDays.THREE_DAYS,
        },
        features: {
            enablePostgresVm: false,
        },
    },
} as const

// Account ID helpers with validation
const getAccountId = (envVar: string, stage: string): string => {
    const accountId =
        process.env[envVar] || process.env.CDK_DEFAULT_ACCOUNT || ''
    if (['val', 'prod'].includes(stage) && !accountId) {
        throw new Error(
            `${envVar} environment variable is required for ${stage} environment`
        )
    }
    if (accountId && !/^\d{12}$/.test(accountId)) {
        throw new Error(
            `Invalid AWS account ID format: ${accountId}. Must be 12 digits.`
        )
    }
    return accountId
}

export const PERSISTENT_STAGES: readonly string[] = ['dev', 'val', 'qa', 'prod']

/**
 * Detect if stage is a review environment
 */
export function isReviewEnvironment(stage: string): boolean {
    return !PERSISTENT_STAGES.includes(stage)
}

/**
 * Validate stage name follows AWS resource naming rules
 */
function validateStageName(stage: string): void {
    // Rule 1: Only lowercase alphanumeric characters (allowing hyphens for existing compatibility)
    if (!/^[a-z0-9-]+$/.test(stage)) {
        throw new Error(
            `Invalid stage name '${stage}': must contain only lowercase letters, numbers, and hyphens`
        )
    }

    // Rule 2: Length constraints (2-23 characters to avoid AWS resource name limits)
    if (stage.length < 2) {
        throw new Error(
            `Invalid stage name '${stage}': must be at least 2 characters long`
        )
    }
    if (stage.length > 23) {
        throw new Error(
            `Invalid stage name '${stage}': must be 23 characters or less to avoid AWS resource name limits`
        )
    }

    // Rule 3: Must start with a letter, cannot end with hyphen, no consecutive hyphens
    if (!/^[a-z]/.test(stage)) {
        throw new Error(
            `Invalid stage name '${stage}': must start with a lowercase letter`
        )
    }
    if (stage.endsWith('-')) {
        throw new Error(
            `Invalid stage name '${stage}': cannot end with a hyphen`
        )
    }
    if (stage.includes('--')) {
        throw new Error(
            `Invalid stage name '${stage}': cannot contain consecutive hyphens`
        )
    }

    // Rule 4: Cannot contain 'aws' (reserved by AWS)
    if (stage.includes('aws')) {
        throw new Error(
            `Invalid stage name '${stage}': cannot contain 'aws' (reserved by AWS)`
        )
    }
}

/**
 * Get environment configuration for any stage using composition
 */
export function getEnvironment(stage: string): EnvironmentConfig {
    if (!process.env.AWS_REGION) {
        throw new Error('AWS_REGION environment variable is required')
    }

    // Validate stage name follows AWS naming rules
    validateStageName(stage)

    // Determine actual stage for review environments (branch-based deployments)
    const configStage = isReviewEnvironment(stage) ? 'review' : stage
    const overrides =
        STAGE_OVERRIDES[configStage as keyof typeof STAGE_OVERRIDES]

    if (!overrides) {
        throw new Error(
            `Unknown environment: ${stage}. Must be one of: dev, val, prod, qa, or a review environment`
        )
    }

    const accountEnvVar =
        configStage === 'review'
            ? 'DEV_ACCOUNT_ID'
            : `${configStage.toUpperCase()}_ACCOUNT_ID`

    return {
        account: getAccountId(accountEnvVar, configStage),
        region: BASE_CONFIG.region,
        environment: configStage as Environment,
        database: { ...BASE_CONFIG.database, ...overrides.database },
        lambda: { ...BASE_CONFIG.lambda, ...overrides.lambda },
        monitoring: overrides.monitoring,
        features: overrides.features,
    }
}

/**
 * Get CDK environment object for AWS CDK
 */
export function getCdkEnvironment(stage: string) {
    const config = getEnvironment(stage)
    return {
        account: config.account,
        region: config.region,
    }
}
