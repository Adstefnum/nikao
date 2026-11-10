Pod::Spec.new do |s|
  s.name           = 'NikaoLock'
  s.version        = '1.0.0'
  s.summary        = 'Nikao blocker: Screen Time, DNS-over-HTTPS and Safari content blocker'
  s.author         = 'Nikao'
  s.homepage       = 'https://nikao-relay.vercel.app'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.swift_version  = '5.9'
  s.frameworks     = 'FamilyControls', 'ManagedSettings', 'NetworkExtension', 'SafariServices', 'SwiftUI'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files   = '**/*.{h,m,swift}'
end
