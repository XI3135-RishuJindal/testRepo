module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 21.19"

  # Cluster core settings
  name               = var.cluster_name != "" ? var.cluster_name : "${local.base_name}-eks"
  kubernetes_version = var.kubernetes_version

  # Place control-plane ENIs and nodes in public subnets (dev only)
  vpc_id     = module.vpc.vpc_id
  subnet_ids = module.vpc.public_subnets

  # Dev ergonomics: public API endpoint (tighten CIDRs for corp IPs)
  endpoint_public_access       = true
  endpoint_public_access_cidrs = var.api_allowed_cidrs
  endpoint_private_access      = false

  # Security baselines
  enable_irsa                = true
  create_cloudwatch_log_group = true
  enabled_log_types           = ["api", "audit", "authenticator"]

  # Core addons on most recent versions
  addons = {
    coredns = {
      most_recent = true
    }
    kube-proxy = {
      most_recent = true
    }
    vpc-cni = {
      most_recent = true
    }
    eks-pod-identity-agent = {
      most_recent = true
    }
  }

  # Small, fixed-size managed node group for dev (no autoscaling)
  eks_managed_node_groups = {
    default = {
      name           = "${local.base_name}-mng"
      subnet_ids     = module.vpc.public_subnets
      instance_types = ["t3.small"]
      disk_size      = 20

      min_size     = 1
      max_size     = 1
      desired_size = 1

      labels = {
        workload = "general"
        env      = var.environment
      }

      tags = local.tags
    }
  }

  tags = local.tags
}