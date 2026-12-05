import { styled } from '@mui/material/styles';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell, { tableCellClasses } from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Modal from '@mui/material/Modal';
import TextField from '@mui/material/TextField';
import Edit from '@mui/icons-material/Edit';
import Add from '@mui/icons-material/Add';
import { useDispatch, useSelector } from 'react-redux';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchServicesBySalonId, updateService } from '../../Redux/ServiceOffering/action';
import { fetchSalonByOwner } from '../../Redux/Salon/action';

const FALLBACK_SERVICE_IMAGE = 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=300&q=80';

const StyledTableCell = styled(TableCell)(({ theme }) => ({
  [`&.${tableCellClasses.head}`]: {
    backgroundColor: theme.palette.common.black,
    color: theme.palette.common.white,
  },
  [`&.${tableCellClasses.body}`]: {
    fontSize: 14,
  },
}));

const StyledTableRow = styled(TableRow)(({ theme }) => ({
  '&:nth-of-type(odd)': {
    backgroundColor: theme.palette.action.hover,
  },
  '&:last-child td, &:last-child th': {
    border: 0,
  },
}));

export default function ServiceTable() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const salon = useSelector((state) => state.salon);
  const service = useSelector((state) => state.service);
  const [editingService, setEditingService] = useState(null);

  useEffect(() => {
    const jwt = localStorage.getItem('jwt');
    if (salon.salon?.id) {
      dispatch(
        fetchServicesBySalonId({
          salonId: salon.salon.id,
          jwt,
          categoryId: null
        })
      );
    } else if (jwt && !salon.salon && !salon.loading && !salon.error) {
      dispatch(fetchSalonByOwner(jwt));
    }
  }, [salon.salon, salon.loading, salon.error, dispatch]);

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingService?.id) return;
    dispatch(updateService(editingService.id, {
      ...editingService,
      price: Number(editingService.price),
      duration: Number(editingService.duration),
    }));
    setEditingService(null);
  };

  const serviceList = Array.isArray(service?.services) ? service.services : [];

  return (
    <>
      <div className="flex justify-between items-center pb-5">
        <h1 className="font-bold text-2xl text-gray-800">Salon Services</h1>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => navigate('/salon-dashboard/add-services')}
          sx={{ textTransform: 'none' }}
        >
          Add Service
        </Button>
      </div>

      <TableContainer component={Paper} className="shadow-md rounded-lg">
        <Table sx={{ minWidth: 700 }} aria-label="services table">
          <TableHead>
            <TableRow>
              <StyledTableCell>Image</StyledTableCell>
              <StyledTableCell align="left">Title</StyledTableCell>
              <StyledTableCell align="center">Duration</StyledTableCell>
              <StyledTableCell align="right">Price</StyledTableCell>
              <StyledTableCell align="center">Update</StyledTableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {service?.loading ? (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 6 }}>
                  <CircularProgress />
                  <p className="text-gray-500 mt-2">Loading services...</p>
                </TableCell>
              </TableRow>
            ) : serviceList.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 6 }}>
                  <p className="text-gray-500 text-lg mb-3">No services found for your salon.</p>
                  <Button
                    variant="outlined"
                    startIcon={<Add />}
                    onClick={() => navigate('/salon-dashboard/add-services')}
                  >
                    Add Your First Service
                  </Button>
                </TableCell>
              </TableRow>
            ) : (
              serviceList.map((item) => (
                <StyledTableRow key={item.id || item.name}>
                  <StyledTableCell component="th" scope="row">
                    <div className='flex gap-1 flex-wrap'>
                      <img
                        className='w-16 h-16 object-cover rounded-md border'
                        src={item.image || FALLBACK_SERVICE_IMAGE}
                        alt={item.name}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = FALLBACK_SERVICE_IMAGE;
                        }}
                      />
                    </div>
                  </StyledTableCell>
                  <StyledTableCell align="left">
                    <div className="font-medium text-gray-900">{item.name}</div>
                    <div className="text-xs text-gray-500 truncate max-w-xs">{item.description}</div>
                  </StyledTableCell>
                  <StyledTableCell align="center">{item.duration} mins</StyledTableCell>
                  <StyledTableCell align="right">₹{item.price}</StyledTableCell>
                  <StyledTableCell align="center">
                    <IconButton color="primary" onClick={() => setEditingService({ ...item })} aria-label="Edit service">
                      <Edit />
                    </IconButton>
                  </StyledTableCell>
                </StyledTableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Modal open={Boolean(editingService)} onClose={() => setEditingService(null)}>
        <form onSubmit={handleSaveEdit} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[92vw] max-w-md bg-white rounded-xl shadow-2xl p-6 space-y-4">
          <h2 className="text-xl font-bold text-gray-900">Edit Service</h2>
          <TextField
            fullWidth
            label="Service Name"
            value={editingService?.name || ''}
            onChange={(e) => setEditingService((prev) => ({ ...prev, name: e.target.value }))}
            required
          />
          <TextField
            fullWidth
            multiline
            rows={2}
            label="Description"
            value={editingService?.description || ''}
            onChange={(e) => setEditingService((prev) => ({ ...prev, description: e.target.value }))}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <TextField
              fullWidth
              type="number"
              label="Price (₹)"
              value={editingService?.price ?? ''}
              onChange={(e) => setEditingService((prev) => ({ ...prev, price: e.target.value }))}
              required
            />
            <TextField
              fullWidth
              type="number"
              label="Duration (mins)"
              value={editingService?.duration ?? ''}
              onChange={(e) => setEditingService((prev) => ({ ...prev, duration: e.target.value }))}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outlined" onClick={() => setEditingService(null)}>Cancel</Button>
            <Button variant="contained" type="submit">Save Changes</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}