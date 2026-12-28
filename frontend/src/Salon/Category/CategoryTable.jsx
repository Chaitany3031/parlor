import { styled } from '@mui/material/styles';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell, { tableCellClasses } from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import { useDispatch, useSelector } from 'react-redux';
import { useEffect } from 'react';
import {getCategoriesBySalon} from '../../Redux/Category/action'
import { IconButton } from '@mui/material';
import { Edit } from '@mui/icons-material';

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
  // hide last border
  '&:last-child td, &:last-child th': {
    border: 0,
  },
}));

export default function CategoryTable() {
  const dispatch = useDispatch()
  const salon = useSelector((state) => state.salon)
  const category = useSelector((state) => state.category)
  useEffect(() => {
    if (salon.salon?.id) {
      dispatch(getCategoriesBySalon({
        jwt: localStorage.getItem('jwt'),
        salonId: salon.salon.id
      }))
    }
  }, [salon.salon, dispatch])
  return (
    <>
    <TableContainer component={Paper}>
      <Table sx={{ minWidth: 700 }} aria-label="customized table">
        <TableHead>
          <TableRow>
            <StyledTableCell>Image</StyledTableCell>
            <StyledTableCell align="right">Title</StyledTableCell>
            <StyledTableCell align="right">Update</StyledTableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {(category?.categories || []).map((item, index) => (
            <StyledTableRow key={item.id || item.name || index}>
              <StyledTableCell component="th" scope="row">
               <div className='flex gap-1 flex-wrap'>
                <img
                  className='w-20 h-16 object-cover rounded-md'
                  src={item.image || 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=200&q=80'}
                  alt={item.name}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=200&q=80';
                  }}
                />
                </div>
              </StyledTableCell>
              <StyledTableCell align="right">{item.name}</StyledTableCell>
              <StyledTableCell className='space-y-2' align="right">
                <IconButton disabled title="Category ID">
                  <Edit/> 
                </IconButton>
              </StyledTableCell>
             {/* <StyledTableCell align="right">{row.protein}</StyledTableCell>
             <StyledTableCell align="right">{row.protein}</StyledTableCell>  */}
            </StyledTableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
   </>
  );
}
