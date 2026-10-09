/**
 * RFID File Tracking System - Admin Scripts
 */

document.addEventListener("DOMContentLoaded", function() {
    // 1. Sidebar Toggle Logic
    const sidebarToggleBtn = document.getElementById("sidebarToggle");
    const sidebar = document.getElementById("sidebar");

    if (sidebarToggleBtn && sidebar) {
        sidebarToggleBtn.addEventListener("click", function() {
            sidebar.classList.toggle("collapsed");
        });
    }

    // 2. Submenu Toggle Logic (Accordion)
    const menuItems = document.querySelectorAll(".has-submenu > a");
    
    menuItems.forEach(item => {
        item.addEventListener("click", function(e) {
            e.preventDefault();
            
            const parentLi = this.parentElement;
            
            // Toggle active class on clicked item
            parentLi.classList.toggle("active");
            
            // Optional: Close other submenus (Accordion effect)
            /*
            const siblings = Array.from(parentLi.parentElement.children).filter(child => child !== parentLi);
            siblings.forEach(sibling => {
                if (sibling.classList.contains("has-submenu")) {
                    sibling.classList.remove("active");
                }
            });
            */
        });
    });

    // 3. Initialize Tooltips/Popovers if Bootstrap is loaded
    if (typeof bootstrap !== 'undefined') {
        var tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'))
        var tooltipList = tooltipTriggerList.map(function (tooltipTriggerEl) {
            return new bootstrap.Tooltip(tooltipTriggerEl)
        });
    }
});
