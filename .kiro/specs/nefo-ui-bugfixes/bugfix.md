# Bugfix Requirements Document

## Introduction

This document addresses three critical UI and data structure issues in the NEFO F&B React application:
1. Cart display overlapping menu on desktop layout causing visual overlap and poor user experience
2. ImageCropDialog not appearing during photo upload preventing users from cropping images before upload
3. Role system requiring update from current 'owner', 'manager', 'cashier' to 'owner', 'barista', 'cashier', 'chef' to match business needs

These bugs affect the core user experience for cashiers using the POS system, users uploading profile/menu photos, and system administrators managing user roles.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN viewing the POS page on desktop layout (lg breakpoint and above) THEN the cart panel appears too close to the menu grid causing visual overlap and cramped spacing

1.2 WHEN a user selects a photo for upload (profile picture or menu item image) THEN the ImageCropDialog component does not appear even though the file is selected and crop functionality exists in the codebase

1.3 WHEN attempting to set user roles to 'barista' or 'chef' THEN the system rejects these values because the nefo_role enum only supports 'owner', 'manager', 'cashier'

1.4 WHEN the ImageCropDialog should open (cropOpen state is true and file is provided) THEN the dialog remains hidden preventing users from cropping images before upload

### Expected Behavior (Correct)

2.1 WHEN viewing the POS page on desktop layout (lg breakpoint and above) THEN the cart panel SHALL be positioned with adequate spacing from the menu grid providing a comfortable visual separation

2.2 WHEN a user selects a photo for upload (profile picture or menu item image) THEN the ImageCropDialog SHALL appear immediately allowing the user to crop and adjust the image

2.3 WHEN attempting to set user roles to 'barista' or 'chef' THEN the system SHALL accept these values as valid role options alongside 'owner', 'cashier'

2.4 WHEN the ImageCropDialog should open (cropOpen state is true and file is provided) THEN the dialog SHALL display properly with all crop controls functional

### Unchanged Behavior (Regression Prevention)

3.1 WHEN viewing the POS page on mobile layout (below lg breakpoint) THEN the cart panel SHALL CONTINUE TO display as a modal overlay without affecting menu visibility

3.2 WHEN users upload images after cropping THEN the upload process SHALL CONTINUE TO work correctly with the cropped image files

3.3 WHEN existing user roles ('owner', 'cashier') are used THEN the system SHALL CONTINUE TO accept and process these roles correctly

3.4 WHEN the cart functionality is used (adding items, adjusting quantities, checkout) THEN all cart operations SHALL CONTINUE TO function normally regardless of layout positioning

3.5 WHEN users interact with the ImageCropDialog controls (zoom, rotation, positioning) THEN these controls SHALL CONTINUE TO work as expected once the dialog is visible

3.6 WHEN database queries reference user roles THEN existing queries SHALL CONTINUE TO work with both old and new role values

3.7 WHEN the POS layout renders on different screen sizes THEN the responsive behavior SHALL CONTINUE TO adapt appropriately with only the desktop spacing being adjusted