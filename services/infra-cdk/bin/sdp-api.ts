#!/usr/bin/env node
import 'source-map-support/register'
import { App, DefaultStackSynthesizer, Tags } from 'aws-cdk-lib'
import { AppConfigLoader } from '../lib/config/app'
import { getEnvironment } from '../lib/config/environments'
import { ResourceNames } from '../lib/config/shared'
import { SdpApiStack } from '../lib/stacks/sdp-api'

const { stage } = AppConfigLoader.load()
const app = new App({
    defaultStackSynthesizer: new DefaultStackSynthesizer({
        qualifier: 'mcreview',
    }),
})

new SdpApiStack(app, ResourceNames.stackName('sdp-api', stage), {
    stage,
    stageConfig: getEnvironment(stage),
})

Tags.of(app).add(
    'Repository',
    'https://github.com/Enterprise-CMCS/managed-care-review'
)

app.synth()
