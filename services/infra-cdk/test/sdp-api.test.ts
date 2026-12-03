import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { App } from 'aws-cdk-lib'
import { Match, Template } from 'aws-cdk-lib/assertions'
import { getEnvironment, PERSISTENT_STAGES } from '../lib/config/environments'
import { SdpApiStack } from '../lib/stacks/sdp-api'

void describe('SDP API infrastructure', () => {
    for (const stage of PERSISTENT_STAGES) {
        void it(`provisions standalone credentials for ${stage}`, (t) => {
            t.mock.property(process, 'env', {
                ...process.env,
                AWS_REGION: 'us-east-1',
                [`${stage.toUpperCase()}_ACCOUNT_ID`]: '123456789012',
            })
            const stack = new SdpApiStack(new App(), 'SdpApi', {
                stage,
                stageConfig: getEnvironment(stage),
            })
            assert.equal(stack.stackName, `sdp-api-${stage}-cdk`)
            assert.equal(stack.dependencies.length, 0)

            const template = Template.fromStack(stack)
            const secretName = `sdp-api-credentials-${stage}-cdk` // pragma: allowlist secret
            template.resourceCountIs('AWS::SecretsManager::Secret', 1)
            const secretId = template.getResourceId(
                'AWS::SecretsManager::Secret',
                {
                    Properties: { Name: secretName },
                }
            )
            template.hasResource('AWS::SecretsManager::Secret', {
                Properties: {
                    Name: secretName,
                    SecretString: '{}',
                    GenerateSecretString: Match.absent(),
                },
                DeletionPolicy: 'RetainExceptOnCreate',
                UpdateReplacePolicy: 'Retain',
            })
            const deny = {
                Effect: 'Deny',
                Principal: { AWS: '*' },
                Resource: '*',
            }
            const readActions = [
                'secretsmanager:GetSecretValue',
                'secretsmanager:DescribeSecret',
            ]
            const cdkManaged = { 'aws:PrincipalTag/ManagedBy': 'CDK' }
            const otherStage = { 'aws:PrincipalTag/Environment': stage }
            template.hasResource('AWS::SecretsManager::ResourcePolicy', {
                Properties: {
                    SecretId: { Ref: secretId },
                    ResourcePolicy: {
                        Statement: [
                            {
                                ...deny,
                                NotAction: readActions,
                                Condition: Match.exact({
                                    StringEquals: cdkManaged,
                                    StringNotEquals: otherStage,
                                }),
                            },
                            {
                                ...deny,
                                Action: readActions,
                                Condition: Match.exact({
                                    StringEquals: cdkManaged,
                                    StringNotEquals:
                                        stage === 'dev'
                                            ? {
                                                  ...otherStage,
                                                  'aws:PrincipalTag/Service':
                                                      'app-api',
                                              }
                                            : otherStage,
                                }),
                            },
                            ...(stage === 'dev'
                                ? [
                                      {
                                          ...deny,
                                          Action: readActions,
                                          Condition: Match.exact({
                                              StringEquals: cdkManaged,
                                              StringEqualsIfExists: {
                                                  'aws:PrincipalTag/Environment':
                                                      ['val', 'qa', 'prod'],
                                              },
                                          }),
                                      },
                                  ]
                                : []),
                        ],
                    },
                },
                DeletionPolicy: 'RetainExceptOnCreate',
                UpdateReplacePolicy: 'Retain',
            })
            template.hasOutput('SdpApiCredentialsSecretName', {
                Value: secretName,
            })
            template.resourceCountIs('AWS::Lambda::Function', 0)
            template.resourceCountIs('AWS::IAM::Policy', 0)
        })
    }

    void it('rejects PR review deployments', (t) => {
        t.mock.property(process, 'env', {
            ...process.env,
            AWS_REGION: 'us-east-1',
            DEV_ACCOUNT_ID: '123456789012',
        })
        const stage = 'pr-123'
        const app = new App()
        assert.throws(
            () =>
                new SdpApiStack(app, 'SdpApi', {
                    stage,
                    stageConfig: getEnvironment(stage),
                }),
            /only available in dev, val, qa, and prod/
        )
        assert.equal(app.node.tryFindChild('SdpApi'), undefined)
    })
})
