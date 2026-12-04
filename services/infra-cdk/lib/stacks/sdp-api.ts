import { CfnOutput, RemovalPolicy, SecretValue } from 'aws-cdk-lib'
import { AnyPrincipal, Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam'
import { ResourcePolicy, Secret } from 'aws-cdk-lib/aws-secretsmanager'
import type { Construct } from 'constructs'
import { isReviewEnvironment, PERSISTENT_STAGES } from '../config/environments'
import { BaseStack, type BaseStackProps } from '../constructs/base'

export class SdpApiStack extends BaseStack {
    constructor(
        scope: Construct,
        id: string,
        props: Omit<BaseStackProps, 'serviceName'>
    ) {
        if (isReviewEnvironment(props.stage)) {
            throw new Error(
                'The SDP API stack is only available in dev, val, qa, and prod'
            )
        }

        super(scope, id, {
            ...props,
            serviceName: 'sdp-api',
            description: 'External SDP API integration infrastructure',
        })

        const secretName = `sdp-api-credentials-${this.stage}-cdk` // pragma: allowlist secret
        const removalPolicy = RemovalPolicy.RETAIN_ON_UPDATE_OR_DELETE
        const secret = new Secret(this, 'SdpApiCredentials', {
            secretName,
            description: `SDP API credentials for ${this.stage}; populated after deployment`,
            // A non-sensitive starter value enables editing in the AWS console.
            secretStringValue: SecretValue.unsafePlainText('{}'),
            removalPolicy,
        })

        // Cross-stage runtime access is read-only, and only review App API
        // roles can use the Dev credential through their existing read grant.
        const policy = new ResourcePolicy(this, 'SdpApiCredentialsPolicy', {
            secret,
        })
        const readActions = [
            'secretsmanager:GetSecretValue',
            'secretsmanager:DescribeSecret',
        ]
        const cdkManaged = { 'aws:PrincipalTag/ManagedBy': 'CDK' }
        const otherStage = { 'aws:PrincipalTag/Environment': this.stage }
        const deny = {
            effect: Effect.DENY,
            principals: [new AnyPrincipal()],
            resources: ['*'],
        }
        policy.document.addStatements(
            new PolicyStatement({
                ...deny,
                notActions: readActions,
                conditions: {
                    StringEquals: cdkManaged,
                    StringNotEquals: otherStage,
                },
            }),
            new PolicyStatement({
                ...deny,
                actions: readActions,
                conditions: {
                    StringEquals: cdkManaged,
                    StringNotEquals: {
                        ...otherStage,
                        ...(this.stage === 'dev' && {
                            'aws:PrincipalTag/Service': 'app-api',
                        }),
                    },
                },
            })
        )
        if (this.stage === 'dev') {
            // Do not let the App API exception apply to other persistent
            // stages or to roles without an Environment tag.
            policy.document.addStatements(
                new PolicyStatement({
                    ...deny,
                    actions: readActions,
                    conditions: {
                        StringEquals: cdkManaged,
                        StringEqualsIfExists: {
                            'aws:PrincipalTag/Environment':
                                PERSISTENT_STAGES.filter(
                                    (stage) => stage !== 'dev'
                                ),
                        },
                    },
                })
            )
        }
        policy.applyRemovalPolicy(removalPolicy)

        new CfnOutput(this, 'SdpApiCredentialsSecretName', {
            value: secretName,
            description:
                'Name of the SDP API secret to populate after deployment',
        })
    }
}
