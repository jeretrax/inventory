#!/usr/bin/env bash
set -euo pipefail

# Matches the existing WAYWO environment and registry.
subscription='98d1e9e5-d416-4e0b-b1dc-c3617eb2e2e7'
resource_group='rg-traxler-waywo-prod'
environment='cae-traxler-waywo-prod'
app='inventory'
az account set --subscription "$subscription"

existing=$(az containerapp list -g "$resource_group" --query "[?name=='inventory'].name | [0]" -o tsv)
if [[ -z "$existing" ]]; then
  az containerapp create --name "$app" --resource-group "$resource_group" \
    --environment "$environment" --image mcr.microsoft.com/k8se/quickstart:latest \
    --cpu 0.25 --memory 0.5Gi --min-replicas 0 --max-replicas 1 \
    --system-assigned --only-show-errors --output none
fi
az containerapp show -g "$resource_group" -n "$app" \
  --query '{name:name,principalId:identity.principalId,environment:properties.managedEnvironmentId,ingress:properties.configuration.ingress}' -o json
