# IDs from the provided context to embed in names and tags (do not change)
locals {
  org_id     = "95bd4e80-e002-4fe5-ab71-fa85aad9fec8"
  project_id = "9f32d71f-e3f0-4b7c-80e0-0dd79fd1c6fa"

  org_short     = replace(substr(local.org_id, 0, 8), "/[^a-zA-Z0-9]/", "")
  project_short = replace(substr(local.project_id, 0, 8), "/[^a-zA-Z0-9]/", "")

  # Name prefix and standardized resource names
  name_prefix = "org-${local.org_short}-prj-${local.project_short}"
  base_name   = "${local.name_prefix}-${var.environment}"

  # Compute AZs to use (1 AZ for dev by default)
  azs = slice(data.aws_availability_zones.available.names, 0, var.single_az ? 1 : 2)

  # Deterministic /24 public subnets carved from VPC CIDR per AZ index
  public_subnets = [for i in range(length(local.azs)) : cidrsubnet(var.vpc_cidr, 8, i)]

  # Centralized tag map (merged into provider default_tags automatically)
  tags = merge(
    {
      Name        = local.base_name
      Environment = var.environment
      ManagedBy   = "iac-agent"
    },
    var.tags
  )
}