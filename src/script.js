/**
 * Student Management Portal - JavaScript
 * Connects to AWS Serverless Backend API
 */

(function() {
    'use strict';

    // Configuration
    const API_BASE_URL = 'https://1xnxqoo2d9.execute-api.us-east-1.amazonaws.com/dev';
    const API_ENDPOINTS = {
        students: '/students',
        studentById: (id) => `/students/${id}`
    };

    // DOM Elements
    const elements = {
        header: document.querySelector('.header'),
        navToggle: document.querySelector('.nav-toggle'),
        navMenu: document.querySelector('.nav-menu'),
        navLinks: document.querySelectorAll('.nav-link'),
        totalStudents: document.getElementById('totalStudents'),
        studentsTableBody: document.getElementById('studentsTableBody'),
        studentsTable: document.getElementById('studentsTable'),
        emptyState: document.getElementById('emptyState'),
        loadingState: document.getElementById('loadingState'),
        refreshBtn: document.getElementById('refreshBtn'),
        registerForm: document.getElementById('registerForm'),
        studentName: document.getElementById('studentName'),
        studentEmail: document.getElementById('studentEmail'),
        studentCourse: document.getElementById('studentCourse'),
        submitBtn: document.getElementById('submitBtn'),
        nameError: document.getElementById('nameError'),
        emailError: document.getElementById('emailError'),
        courseError: document.getElementById('courseError'),
        deleteModal: document.getElementById('deleteModal'),
        deleteStudentName: document.getElementById('deleteStudentName'),
        closeModal: document.getElementById('closeModal'),
        cancelDelete: document.getElementById('cancelDelete'),
        confirmDelete: document.getElementById('confirmDelete'),
        toastContainer: document.getElementById('toastContainer')
    };

    let students = [];
    let studentToDelete = null;

    // Initialization
    function init() {
        setupEventListeners();
        loadStudents();
    }

    // Event Listeners
    function setupEventListeners() {
        elements.navToggle.addEventListener('click', toggleMobileNav);
        
        elements.navLinks.forEach(link => {
            link.addEventListener('click', function(e) {
                const targetId = this.getAttribute('href');
                if (targetId.startsWith('#')) {
                    e.preventDefault();
                    const target = document.querySelector(targetId);
                    if (target) {
                        const headerHeight = elements.header.offsetHeight;
                        const targetPosition = target.offsetTop - headerHeight - 20;
                        window.scrollTo({
                            top: targetPosition,
                            behavior: 'smooth'
                        });
                    }
                    elements.navMenu.classList.remove('active');
                }
            });
        });

        window.addEventListener('scroll', handleScroll);
        elements.refreshBtn.addEventListener('click', loadStudents);
        elements.registerForm.addEventListener('submit', handleRegistration);

        elements.closeModal.addEventListener('click', closeModal);
        elements.cancelDelete.addEventListener('click', closeModal);
        elements.confirmDelete.addEventListener('click', confirmDeleteStudent);
        elements.deleteModal.querySelector('.modal-overlay').addEventListener('click', closeModal);

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && elements.deleteModal.classList.contains('visible')) {
                closeModal();
            }
        });
    }

    // Navigation Functions
    function toggleMobileNav() {
        elements.navMenu.classList.toggle('active');
    }

    function handleScroll() {
        if (window.scrollY > 50) {
            elements.header.classList.add('scrolled');
        } else {
            elements.header.classList.remove('scrolled');
        }

        const sections = document.querySelectorAll('section[id]');
        const scrollPosition = window.scrollY + 100;

        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            const sectionHeight = section.offsetHeight;
            const sectionId = section.getAttribute('id');

            if (scrollPosition >= sectionTop && scrollPosition < sectionTop + sectionHeight) {
                elements.navLinks.forEach(link => {
                    link.classList.remove('active');
                    if (link.getAttribute('href') === `#${sectionId}`) {
                        link.classList.add('active');
                    }
                });
            }
        });
    }

    // API Functions
    async function loadStudents() {
        showLoading(true);
        
        try {
            const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.students}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            
            if (Array.isArray(data)) {
                students = data;
            } else if (data.students && Array.isArray(data.students)) {
                students = data.students;
            } else if (data.body) {
                const parsedBody = typeof data.body === 'string' ? JSON.parse(data.body) : data.body;
                students = Array.isArray(parsedBody) ? parsedBody : (parsedBody.students || []);
            } else {
                students = [];
            }

            renderStudents();
            updateTotalStudents();
            
        } catch (error) {
            console.error('Error loading students:', error);
            showToast('Failed to load students. Please try again.', 'error');
            students = [];
            renderStudents();
        } finally {
            showLoading(false);
        }
    }

    async function registerStudent(studentData) {
        try {
            const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.students}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(studentData)
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            showToast('Student registered successfully!', 'success');
            elements.registerForm.reset();
            await loadStudents();
            
            return true;
            
        } catch (error) {
            console.error('Error registering student:', error);
            showToast(`Failed to register student: ${error.message}`, 'error');
            return false;
        }
    }

    async function deleteStudent(studentId) {
        try {
            const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.studentById(studentId)}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            showToast('Student deleted successfully!', 'success');
            await loadStudents();
            
            return true;
            
        } catch (error) {
            console.error('Error deleting student:', error);
            showToast(`Failed to delete student: ${error.message}`, 'error');
            return false;
        }
    }

    // UI Rendering Functions
    function renderStudents() {
        if (students.length === 0) {
            elements.studentsTable.style.display = 'none';
            elements.emptyState.classList.add('visible');
            elements.studentsTableBody.innerHTML = '';
            return;
        }

        elements.studentsTable.style.display = 'table';
        elements.emptyState.classList.remove('visible');

        elements.studentsTableBody.innerHTML = students.map(student => `
            <tr data-id="${student.id || student.student_id || ''}">
                <td>${student.id || student.student_id || 'N/A'}</td>
                <td><strong>${escapeHtml(student.name)}</strong></td>
                <td>${escapeHtml(student.email)}</td>
                <td>${escapeHtml(student.course)}</td>
                <td>${formatDate(student.created_at || student.registration_date || student.createdAt)}</td>
                <td>
                    <button class="action-btn action-btn-delete" 
                            onclick="window.openDeleteModal('${student.id || student.student_id}', '${escapeHtml(student.name)}')"
                            title="Delete Student">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            <line x1="10" y1="11" x2="10" y2="17"/>
                            <line x1="14" y1="11" x2="14" y2="17"/>
                        </svg>
                    </button>
                </td>
            </tr>
        `).join('');
    }

    function updateTotalStudents() {
        elements.totalStudents.textContent = students.length;
    }

    function showLoading(show) {
        if (show) {
            elements.loadingState.classList.add('visible');
            elements.studentsTable.style.display = 'none';
            elements.emptyState.classList.remove('visible');
        } else {
            elements.loadingState.classList.remove('visible');
        }
    }

    // Form Handling
    async function handleRegistration(e) {
        e.preventDefault();
        clearFormErrors();

        const name = elements.studentName.value.trim();
        const email = elements.studentEmail.value.trim();
        const course = elements.studentCourse.value;

        let hasError = false;

        if (!name) {
            showFieldError('nameError', 'Full name is required');
            elements.studentName.classList.add('error');
            hasError = true;
        }

        if (!email) {
            showFieldError('emailError', 'Email address is required');
            elements.studentEmail.classList.add('error');
            hasError = true;
        } else if (!isValidEmail(email)) {
            showFieldError('emailError', 'Please enter a valid email address');
            elements.studentEmail.classList.add('error');
            hasError = true;
        }

        if (!course) {
            showFieldError('courseError', 'Please select a course');
            elements.studentCourse.classList.add('error');
            hasError = true;
        }

        if (hasError) return;

        elements.submitBtn.classList.add('loading');
        elements.submitBtn.disabled = true;

        try {
            const success = await registerStudent({
                name: name,
                email: email,
                course: course
            });

            if (success) {
                setTimeout(() => {
                    document.querySelector('#students').scrollIntoView({ 
                        behavior: 'smooth' 
                    });
                }, 500);
            }
        } finally {
            elements.submitBtn.classList.remove('loading');
            elements.submitBtn.disabled = false;
        }
    }

    function clearFormErrors() {
        elements.nameError.textContent = '';
        elements.emailError.textContent = '';
        elements.courseError.textContent = '';
        elements.studentName.classList.remove('error');
        elements.studentEmail.classList.remove('error');
        elements.studentCourse.classList.remove('error');
    }

    function showFieldError(elementId, message) {
        const errorElement = document.getElementById(elementId);
        if (errorElement) {
            errorElement.textContent = message;
        }
    }

    // Modal Functions
    window.openDeleteModal = function(studentId, studentName) {
        studentToDelete = studentId;
        elements.deleteStudentName.textContent = studentName;
        elements.deleteModal.classList.add('visible');
        document.body.style.overflow = 'hidden';
    };

    function closeModal() {
        elements.deleteModal.classList.remove('visible');
        document.body.style.overflow = '';
        studentToDelete = null;
    }

    async function confirmDeleteStudent() {
        if (!studentToDelete) return;

        const deleteBtn = elements.confirmDelete;
        deleteBtn.disabled = true;
        deleteBtn.textContent = 'Deleting...';

        try {
            await deleteStudent(studentToDelete);
            closeModal();
        } finally {
            deleteBtn.disabled = false;
            deleteBtn.textContent = 'Delete';
        }
    }

    // Toast Notifications
    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const iconSvg = type === 'success' 
            ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'
            : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';

        toast.innerHTML = `
            <span class="toast-icon">${iconSvg}</span>
            <span class="toast-message">${escapeHtml(message)}</span>
        `;

        elements.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('toast-exit');
            setTimeout(() => {
                toast.remove();
            }, 300);
        }, 5000);
    }

    // Utility Functions
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function formatDate(dateString) {
        if (!dateString) return 'N/A';
        
        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return dateString;
            
            return date.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
        } catch (e) {
            return dateString;
        }
    }

    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // Initialize
    document.addEventListener('DOMContentLoaded', init);

})();