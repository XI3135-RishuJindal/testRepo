variable "region" {
  description = "AWS region to deploy EKS and networking"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name (e.g., dev, staging, prod)"
  type        = string
  default     = "dev"
  validation {
    condition     = can(regex("^(dev|staging|prod)$", var.environment))
    error_message = "environment must be one of: dev, staging, prod."
  }
}

variable "cluster_name" {
  description = "EKS cluster name"
  type        = string
  default     = "eks-dev"
}

variable "kubernetes_version" {
  description = "Kubernetes version (major.minor), e.g., 1.31"
  type        = string
  default     = "1.31"
}

variable "vpc_cidr" {
  description = "CIDR for the new VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "single_az" {
  description = "Use a single AZ (true = dev default)"
  type        = bool
  default     = true
}

variable "api_allowed_cidrs" {
  description = "CIDR ranges allowed to reach the EKS public API endpoint (dev default is open; tighten for corp ranges)"
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "owner" {
  description = "Owner tag value"
  type        = string
  default     = "platform-team"
}

variable "cost_center" {
  description = "Cost center tag value"
  type        = string
  default     = "ENG-PLATFORM"
}

variable "tags" {
  description = "Additional tags to apply to all resources"
  type        = map(string)
  default     = {}
}