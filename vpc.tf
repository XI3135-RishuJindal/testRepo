module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 6.6"

  name = "${local.base_name}-vpc"
  cidr = var.vpc_cidr

  azs            = local.azs
  public_subnets = local.public_subnets

  # Dev defaults: public subnets only, no NAT
  enable_nat_gateway = false
  single_nat_gateway = false

  # Useful for instances in public subnets
  map_public_ip_on_launch = true

  # Minimal flow logs disabled for dev; enable for prod
  enable_flow_log = false

  tags = local.tags
}