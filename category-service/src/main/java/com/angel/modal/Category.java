package com.angel.modal;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Entity
@Data
public class Category {
    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private Long id;
    @NotBlank(message = "Category name is required")
    @Column(nullable = false)
    private String name;
    @Column(length = 1000)
    private String image;
    @Column(nullable = false)
    private Long salonId;
}
