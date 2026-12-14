// AWS-WAF: each stage's web ACL ARN as an edge-mode test gives it (`-c xr:webAclArn:<stage>`); Sample account and ids.
export const sampleWebAclArn = (stage: "staging" | "production") => `arn:aws:wafv2:us-east-1:123456789012:global/webacl/xr-${stage}-edge/${stage === "staging" ? "473e64fd-f30b-4765-81a0-62ad96dd167a" : "0b1c2d3e-4f50-4617-8293-a4b5c6d7e8f9"}`;
// with each stage's WAF mode, which edge mode requires before it builds a stage's WAF and home stacks
export const WEB_ACL_CONTEXT = { "xr:webAclArn:staging": sampleWebAclArn("staging"), "xr:webAclArn:production": sampleWebAclArn("production"), "xr:wafMode:staging": "count", "xr:wafMode:production": "count" };
