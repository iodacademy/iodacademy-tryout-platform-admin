import Swal from 'sweetalert2';

// Custom themed SweetAlert instance
const Swal2 = Swal.mixin({
  customClass: {
    container: '!z-[100000]',
    popup: '!rounded-2xl !shadow-2xl !border !border-white/60 !backdrop-blur-md !bg-white/90 !font-sans',
    title: '!text-slate-800 !font-extrabold !text-lg',
    htmlContainer: '!text-slate-500 !text-sm',
    confirmButton: '!rounded-xl !font-bold !px-6 !py-2.5 !text-sm !shadow-lg',
    cancelButton: '!rounded-xl !font-bold !px-6 !py-2.5 !text-sm !bg-white !text-slate-500 !border !border-slate-200 hover:!bg-slate-50',
    icon: '!border-none',
  },
  buttonsStyling: true,
  showClass: {
    popup: 'animate__animated animate__fadeInDown animate__faster',
  },
  hideClass: {
    popup: 'animate__animated animate__fadeOutUp animate__faster',
  },
});

export const showConfirm = ({ title, text, confirmText = 'Ya, Lanjutkan', cancelText = 'Batal', icon = 'question', confirmColor = '#3b82f6' }) => {
  return Swal2.fire({
    title,
    html: text,
    icon,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: confirmColor,
    reverseButtons: true,
  });
};

export const showSuccess = ({ title, text }) => {
  return Swal2.fire({
    title,
    html: text,
    icon: 'success',
    confirmButtonText: 'OK',
    confirmButtonColor: '#3b82f6',
    timer: 2500,
    timerProgressBar: true,
  });
};

export const showError = ({ title, text }) => {
  return Swal2.fire({
    title,
    html: text || "Terjadi kesalahan sistem",
    icon: 'error',
    confirmButtonText: 'Mengerti',
    confirmButtonColor: '#ef4444',
  });
};

export const showToast = ({ title, icon = 'success' }) => {
  const Toast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 2500,
    timerProgressBar: true,
    customClass: {
      container: '!z-[100000]',
      popup: '!rounded-xl !shadow-lg !border !border-white/60 !font-sans !text-sm !font-bold',
    },
  });
  return Toast.fire({ icon, title });
};

export const showLoading = ({ title, text }) => {
  return Swal2.fire({
    title,
    html: text,
    allowOutsideClick: false,
    didOpen: () => {
      Swal2.showLoading();
    },
  });
};

export const closeSwal = () => {
  Swal2.close();
};

export default Swal2;
