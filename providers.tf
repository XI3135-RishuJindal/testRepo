terraform {
  required_version = ">= 1.5.7"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.43"
    }
    tls = {
      source  = "hashicorp/tls"
      version = "~> 4.0"
    }
    time = {
      source  = "hashicorp/time"
      version = "~> 0.11"
    }
  }

  # Remote state backend (adjust names if you already have a shared backend)
  backend "s3" {
    bucket         = "tfstate-eks-dev-95bd4e80"
    key            = "dev/eks/terraform.tfstate"
    region         = "us-east-1"
    dynamodb_table = "tfstate-eks-lock"
    encrypt        = true
  }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = merge(
      {
        Environment = var.environment
        Project     = "project-${local.project_short}"
        Owner       = var.owner
        CostCenter  = var.cost_center
        ManagedBy   = "iac-agent"
        OrgId       = local.org_id
        ProjectId   = local.project_id
      },
      var.tags
    )
  }
}